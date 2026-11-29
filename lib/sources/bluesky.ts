import { Agent, CredentialSession } from "@atproto/api";
import type { AppBskyFeedDefs } from "@atproto/api";
import { parseKeywords } from "./keywords";
import { SourceError, type Post, type SourceAdapter } from "./types";

// READ-ONLY: this adapter only calls search. It never posts, replies or sends messages.

// Posts shorter than this are rarely about a life event ("congrats!!"), so we skip them.
const MIN_TEXT_LENGTH = 25;

// Logging in on every search would quickly hit Bluesky's login rate limit, so we log in
// once per server instance and reuse the session. The library refreshes it when needed.
let agentPromise: Promise<Agent> | null = null;

function getAgent(): Promise<Agent> {
  const identifier = process.env.BLUESKY_HANDLE;
  const password = process.env.BLUESKY_APP_PASSWORD;

  if (!identifier || !password) {
    throw new SourceError(
      "Bluesky is not configured on the server. Try sample data instead.",
      503,
    );
  }

  if (!agentPromise) {
    agentPromise = (async () => {
      const session = new CredentialSession(new URL("https://bsky.social"));
      await session.login({ identifier, password });
      return new Agent(session);
    })();

    // If login fails, forget the promise so the next search tries again.
    agentPromise.catch(() => {
      agentPromise = null;
    });
  }
  return agentPromise;
}

// Post URIs look like "at://did:plc:abc123/app.bsky.feed.post/3kxyz".
// The last part (the "rkey") is what bsky.app uses in its links.
function toWebUrl(uri: string, handle: string): string {
  const rkey = uri.split("/").pop();
  return `https://bsky.app/profile/${handle}/post/${rkey}`;
}

function toPost(view: AppBskyFeedDefs.PostView): Post {
  // `record` is typed loosely by the library, so we read the two fields we need carefully.
  const text = typeof view.record.text === "string" ? view.record.text : "";
  const createdAt =
    typeof view.record.createdAt === "string" ? view.record.createdAt : view.indexedAt;

  return {
    id: view.uri,
    platform: "bluesky",
    isSample: false,
    authorHandle: `@${view.author.handle}`,
    authorName: view.author.displayName || undefined,
    text,
    url: toWebUrl(view.uri, view.author.handle),
    createdAt,
  };
}

// Turns library errors into messages an agent can act on.
function toSourceError(error: unknown): SourceError {
  if (error instanceof SourceError) return error;

  const status = (error as { status?: number }).status;
  if (status === 429) {
    return new SourceError(
      "Bluesky is limiting requests right now. Wait a minute and try again, or use sample data.",
      429,
    );
  }
  if (status === 401 || status === 400) {
    return new SourceError(
      "Couldn't sign in to Bluesky. Check the handle and app password in the server settings.",
      502,
    );
  }
  return new SourceError("Bluesky search failed. Try again, or use sample data.", 502);
}

export const blueskyAdapter: SourceAdapter = {
  async search(query, limit) {
    const keywords = parseKeywords(query);
    if (keywords.length === 0) return [];

    try {
      const agent = await getAgent();

      // One search per keyword, run in parallel. Simpler and more predictable than
      // building one combined query string.
      const responses = await Promise.all(
        keywords.map((keyword) =>
          agent.app.bsky.feed.searchPosts({ q: keyword, limit, sort: "latest" }),
        ),
      );

      // Merge results, dropping duplicates (a post can match several keywords).
      const postsById = new Map<string, Post>();
      for (const response of responses) {
        for (const view of response.data.posts) {
          const post = toPost(view);
          if (post.text.length >= MIN_TEXT_LENGTH) postsById.set(post.id, post);
        }
      }

      // Newest first, then cut to the requested limit.
      return [...postsById.values()]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, limit);
    } catch (error) {
      console.error("Bluesky search failed", error);
      throw toSourceError(error);
    }
  },
};
