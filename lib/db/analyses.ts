import type { Analysis } from "@/lib/ai/schema";
import { getCollections } from "./mongo";

// Saved AI analyses, so the same post never costs a second Gemini call
// (only "Regenerate" asks for a new one).

export async function findAnalyses(postKeys: string[]): Promise<Record<string, Analysis>> {
  const collections = await getCollections();
  if (!collections || postKeys.length === 0) return {};

  const docs = await collections.analyses.find({ _id: { $in: postKeys } }).toArray();
  return Object.fromEntries(docs.map((doc) => [doc._id, doc.analysis]));
}

export async function saveAnalysis(postKey: string, analysis: Analysis): Promise<void> {
  const collections = await getCollections();
  if (!collections) return;

  await collections.analyses.replaceOne(
    { _id: postKey },
    { analysis, createdAt: new Date() },
    { upsert: true },
  );
}
