import { z } from "zod";
import { lifeEventKeys } from "@/lib/lifeEvents";

// What we expect back from the AI for one post. Used twice:
// 1. sent to Gemini as a JSON schema, so it knows the exact shape to return
// 2. used to validate the answer, because models can still return odd shapes
export const analysisSchema = z
  .object({
    relevant: z
      .boolean()
      .describe("True only if the post is about the author's own recent life event."),
    lifeEvent: z.enum([...lifeEventKeys, "other", "none"]),
    reason: z
      .string()
      .describe('One short sentence explaining the decision. Say "the author", never "he" or "she".'),
    publicReply: z.string().optional().describe("1-2 sentences. Only when relevant."),
    privateMessage: z.string().optional().describe("2-4 sentences. Only when relevant."),
  })
  // A relevant post must come with both drafts.
  .refine((analysis) => !analysis.relevant || (analysis.publicReply && analysis.privateMessage), {
    message: "Relevant posts need both a public reply and a private message.",
  });

export type Analysis = z.infer<typeof analysisSchema>;
