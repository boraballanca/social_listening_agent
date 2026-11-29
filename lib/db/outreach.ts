import type { Filter } from "mongodb";
import type { MessageType } from "@/lib/cards";
import { authorKey, postKey } from "@/lib/keys";
import type { Post } from "@/lib/sources/types";
import {
  canChangeStatus,
  statusDetails,
  statuses,
  type MessageSource,
  type Status,
} from "@/lib/status";
import { getCollections, type OutreachDoc } from "./mongo";

// Saved outreach: one document per post the agent saved, approved, sent or dismissed.

export class OutreachError extends Error {
  constructor(
    public userMessage: string,
    public status: number,
  ) {
    super(userMessage);
  }
}

// Never return MongoDB's internal _id to the browser.
const withoutId = { projection: { _id: 0 } } as const;

// Saved entries for these posts, plus every entry for the same authors
// (used for the "already contacted" warning).
export async function findOutreachFor(posts: Post[]): Promise<OutreachDoc[]> {
  const collections = await getCollections();
  if (!collections || posts.length === 0) return [];

  return collections.outreach
    .find(
      {
        $or: [
          { postKey: { $in: posts.map(postKey) } },
          { authorKey: { $in: posts.map(authorKey) } },
        ],
      },
      withoutId,
    )
    .sort({ updatedAt: -1 })
    .limit(200)
    .toArray();
}

export interface SaveOutreachInput {
  post: Post;
  status: Status;
  messageType: MessageType;
  message: string;
  messageSource: MessageSource;
  lifeEvent?: string;
}

// Creates or updates the entry for one post. The status rules in lib/status.ts are
// checked here too, so the buttons in the browser are not the only protection.
export async function saveOutreach(input: SaveOutreachInput): Promise<OutreachDoc> {
  const collections = await getCollections();
  if (!collections) {
    throw new OutreachError("Saving is not set up on the server (no database).", 503);
  }

  const key = postKey(input.post);
  const existing = await collections.outreach.findOne({ postKey: key });
  const from = existing?.status ?? null;

  if (!canChangeStatus(from, input.status)) {
    const fromLabel = from ? statusDetails[from].label : "Not saved";
    throw new OutreachError(
      `Can't change "${fromLabel}" to "${statusDetails[input.status].label}". Refresh and try again.`,
      409,
    );
  }
  if (input.status === "approved" && input.message.trim() === "") {
    throw new OutreachError("Write a message before approving.", 400);
  }

  const now = new Date();
  // "Sent manually" records that the approved text was sent, so only the status changes.
  const changes =
    input.status === "sent_manually"
      ? { status: input.status, updatedAt: now }
      : {
          postKey: key,
          authorKey: authorKey(input.post),
          post: input.post,
          lifeEvent: input.lifeEvent,
          messageType: input.messageType,
          message: input.message,
          messageSource: input.messageSource,
          status: input.status,
          updatedAt: now,
        };

  const saved = await collections.outreach.findOneAndUpdate(
    { postKey: key },
    { $set: changes, $setOnInsert: { createdAt: now } },
    { upsert: true, returnDocument: "after", ...withoutId },
  );
  if (!saved) throw new OutreachError("Could not save. Try again.", 500);
  return saved;
}

export interface OutreachFilters {
  status?: Status;
  lifeEvent?: string;
  author?: string; // part of a handle, any case
}

// Entries for the Outreach page, newest first. Returns null when there is no database.
export async function listOutreach(filters: OutreachFilters): Promise<OutreachDoc[] | null> {
  const collections = await getCollections();
  if (!collections) return null;

  const query: Filter<OutreachDoc> = {};
  if (filters.status) query.status = filters.status;
  if (filters.lifeEvent) query.lifeEvent = filters.lifeEvent;
  if (filters.author) {
    // Escape regex characters so the search text is matched literally.
    const escaped = filters.author.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query["post.authorHandle"] = { $regex: escaped, $options: "i" };
  }

  return collections.outreach.find(query, withoutId).sort({ updatedAt: -1 }).limit(200).toArray();
}

// Totals for the Outreach page: entries per status, and how many active
// (not dismissed) entries each author has, to highlight possible double contact.
export async function outreachSummary() {
  const collections = await getCollections();
  const byStatus = Object.fromEntries(statuses.map((status) => [status, 0])) as Record<Status, number>;
  const entriesPerAuthor: Record<string, number> = {};
  if (!collections) return { byStatus, entriesPerAuthor };

  const [statusCounts, authorCounts] = await Promise.all([
    collections.outreach
      .aggregate<{ _id: Status; count: number }>([{ $group: { _id: "$status", count: { $sum: 1 } } }])
      .toArray(),
    collections.outreach
      .aggregate<{ _id: string; count: number }>([
        { $match: { status: { $ne: "dismissed" } } },
        { $group: { _id: "$authorKey", count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);

  for (const { _id, count } of statusCounts) byStatus[_id] = count;
  for (const { _id, count } of authorCounts) entriesPerAuthor[_id] = count;
  return { byStatus, entriesPerAuthor };
}
