import { MongoClient, type Db } from "mongodb";
import type { Analysis } from "@/lib/ai/schema";
import type { OutreachRecord } from "@/lib/outreach";

const DB_NAME = "outreach_agent";

// What each collection stores.
export interface AnalysisDoc {
  _id: string; // postKey
  analysis: Analysis;
  createdAt: Date;
}

export interface OutreachDoc extends Omit<OutreachRecord, "createdAt" | "updatedAt"> {
  createdAt: Date;
  updatedAt: Date;
}

export interface RateLimitDoc {
  _id: string; // "<ip>:<window start>"
  count: number;
  expiresAt: Date;
}

// One connection per server process. In development Next.js reloads modules on every
// edit, so the promise is kept on globalThis to avoid opening a new connection each time.
const cache = globalThis as typeof globalThis & { mongoDb?: Promise<Db> };

// Returns null when MONGODB_URI is not set, so the app still runs without a database
// (search and AI work, nothing is saved).
export async function getDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI;
  if (!uri) return null;

  cache.mongoDb ??= connect(uri).catch((error) => {
    cache.mongoDb = undefined; // try again on the next request
    throw error;
  });
  return cache.mongoDb;
}

async function connect(uri: string): Promise<Db> {
  // ignoreUndefined: optional fields that are undefined are left out instead of saved as null.
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000, ignoreUndefined: true });
  await client.connect();
  const db = client.db(DB_NAME);

  // Safe to run on every start: MongoDB skips indexes that already exist.
  await Promise.all([
    db.collection("outreach").createIndex({ postKey: 1 }, { unique: true }),
    db.collection("outreach").createIndex({ authorKey: 1 }),
    db.collection("outreach").createIndex({ updatedAt: -1 }),
    // MongoDB deletes rate limit counters by itself once expiresAt has passed.
    db.collection("rate_limits").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
  ]);
  return db;
}

export async function getCollections() {
  const db = await getDb();
  if (!db) return null;
  return {
    analyses: db.collection<AnalysisDoc>("analyses"),
    outreach: db.collection<OutreachDoc>("outreach"),
    rateLimits: db.collection<RateLimitDoc>("rate_limits"),
  };
}
