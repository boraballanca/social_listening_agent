import { getCollections } from "./mongo";

// Simple per-IP limit on AI calls, so one visitor of the public demo can't use up
// the whole free Gemini quota. Counted per fixed one-hour window in MongoDB, so it
// works across Vercel's server instances. Saved analyses don't count.
const MAX_AI_CALLS_PER_HOUR = 20;
const WINDOW_MS = 60 * 60 * 1000;

// Counts one AI call for this IP and returns true if it is over the limit.
// Without a database there is no limit (local development).
export async function isRateLimited(ip: string): Promise<boolean> {
  const collections = await getCollections();
  if (!collections) return false;

  const windowStart = Math.floor(Date.now() / WINDOW_MS) * WINDOW_MS;
  const counter = await collections.rateLimits.findOneAndUpdate(
    { _id: `${ip}:${windowStart}` },
    // expiresAt lets MongoDB delete old counters by itself (TTL index in mongo.ts).
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date(windowStart + WINDOW_MS) } },
    { upsert: true, returnDocument: "after" },
  );
  return (counter?.count ?? 0) > MAX_AI_CALLS_PER_HOUR;
}

// The visitor's IP. On Vercel the first x-forwarded-for entry is the real client.
export function clientIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
}
