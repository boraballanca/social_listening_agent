import { z } from "zod";
import { AnalysisError, analyzePost } from "@/lib/ai/analyze";
import type { Analysis } from "@/lib/ai/schema";

// The posts to analyze, in the same shape the search API returns.
const analyzeRequestSchema = z.object({
  posts: z
    .array(
      z.object({
        id: z.string(),
        platform: z.enum(["bluesky", "reddit", "x"]),
        isSample: z.boolean(),
        authorHandle: z.string(),
        authorName: z.string().optional(),
        text: z.string().max(5000),
        url: z.string(),
        createdAt: z.string(),
      }),
    )
    .min(1)
    .max(10),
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

  const results: AnalyzeResult[] = [];

  // One at a time on purpose: the free Gemini tier allows only a few requests per minute.
  for (const post of parsed.data.posts) {
    try {
      const analysis = await analyzePost(post);
      results.push({ postId: post.id, analysis });
    } catch (error) {
      const analysisError =
        error instanceof AnalysisError
          ? error
          : new AnalysisError("failed", "The AI request failed. Try again in a moment.");
      results.push({ postId: post.id, error: analysisError.userMessage, code: analysisError.code });
    }
  }

  return Response.json({ results });
}
