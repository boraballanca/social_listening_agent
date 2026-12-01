import { z } from "zod";
import { AnalysisError, analyzePost } from "@/lib/ai/analyze";
import type { Analysis } from "@/lib/ai/schema";
import { findAnalyses, saveAnalysis } from "@/lib/db/analyses";
import { clientIp, isRateLimited } from "@/lib/db/rateLimit";
import { postKey } from "@/lib/keys";
import { postSchema } from "@/lib/sources/postSchema";

const analyzeRequestSchema = z.object({
  posts: z.array(postSchema).min(1).max(10),
  // true for "Regenerate": skip the saved analysis and ask the AI again.
  refresh: z.boolean().optional(),
});

// One result per post: either an analysis or an error message for that post only.
type AnalyzeResult =
  | { postId: string; analysis: Analysis }
  | { postId: string; error: string; code: string };

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = analyzeRequestSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json({ error: "Invalid analyze request." }, { status: 400 });
  }

  const { posts, refresh } = parsed.data;
  const saved = refresh ? {} : await findAnalyses(posts.map(postKey)).catch(logDbError({}));
  const results: AnalyzeResult[] = [];
  // Set when the AI is unavailable (busy, out of quota, bad key): the other posts
  // would fail the same way, so they get the same error without another call.
  let stopError: AnalysisError | null = null;

  // One at a time on purpose: the free Gemini tier allows only a few requests per minute.
  for (const post of posts) {
    const key = postKey(post);
    if (saved[key]) {
      results.push({ postId: post.id, analysis: saved[key] });
      continue;
    }

    if (stopError) {
      results.push({ postId: post.id, error: stopError.userMessage, code: stopError.code });
      continue;
    }

    try {
      if (await isRateLimited(clientIp(request)).catch(logDbError(false))) {
        results.push({
          postId: post.id,
          error: "AI limit reached for now. Try again in an hour, or write the message yourself.",
          code: "rate_limited",
        });
        continue;
      }
      const analysis = await analyzePost(post);
      await saveAnalysis(key, analysis).catch(logDbError(undefined));
      results.push({ postId: post.id, analysis });
    } catch (error) {
      const analysisError =
        error instanceof AnalysisError
          ? error
          : new AnalysisError("failed", "The AI request failed. Try again in a moment.");
      results.push({ postId: post.id, error: analysisError.userMessage, code: analysisError.code });
      if (["busy", "quota", "not_configured"].includes(analysisError.code)) stopError = analysisError;
    }
  }

  return Response.json({ results });
}

// The saved-analysis cache is a bonus: if the database is down, the AI still works.
function logDbError<T>(fallback: T) {
  return (error: unknown): T => {
    console.error("Database error in /api/analyze", error);
    return fallback;
  };
}
