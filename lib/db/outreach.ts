import type { MessageType } from "@/lib/cards";
import { authorKey, postKey } from "@/lib/keys";
import type { Post } from "@/lib/sources/types";
import { canChangeStatus, statusDetails, type MessageSource, type Status } from "@/lib/status";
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
