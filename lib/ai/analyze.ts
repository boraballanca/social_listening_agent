import { ApiError, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { buildPostPrompt, SYSTEM_PROMPT } from "./prompt";
import { analysisSchema, type Analysis } from "./schema";
import type { Post } from "@/lib/sources/types";

// This is the only file that knows we use Gemini. Switching providers means changing this file.

const DEFAULT_MODEL = "gemini-3.8-flash";

export type AnalysisErrorCode = "not_configured" | "quota" | "busy" | "invalid_response" | "failed";

// Thrown when analysis fails. `userMessage` is safe to show on the card.
export class AnalysisError extends Error {
  code: AnalysisErrorCode;
  userMessage: string;

  constructor(code: AnalysisErrorCode, userMessage: string) {
    super(userMessage);
    this.code = code;
    this.userMessage = userMessage;
  }
}

// The zod schema as plain JSON schema, which Gemini understands.
// "$schema" is metadata Gemini doesn't need; undefined values are dropped when sent.
const responseJsonSchema = { ...z.toJSONSchema(analysisSchema), $schema: undefined };

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) {
    throw new AnalysisError(
      "not_configured",
      "AI suggestions are not set up yet. You can still write your own message.",
    );
  }
  if (!client) client = new GoogleGenAI({ apiKey });
  return client;
}

export async function analyzePost(post: Post): Promise<Analysis> {
  const ai = getClient();

  let responseText: string | undefined;
  try {
    const response = await ai.models.generateContent({
      model: process.env.LLM_MODEL || DEFAULT_MODEL,
      contents: buildPostPrompt(post),
      config: {
        systemInstruction: SYSTEM_PROMPT,
        responseMimeType: "application/json",
        responseJsonSchema,
      },
    });
    responseText = response.text;
  } catch (error) {
    throw toAnalysisError(error);
  }

  // The model should return JSON matching our schema, but we check anyway.
  let json: unknown;
  try {
    json = JSON.parse(responseText ?? "");
  } catch {
    throw invalidResponse(responseText);
  }

  const parsed = analysisSchema.safeParse(json);
  if (!parsed.success) throw invalidResponse(responseText);

  const analysis = parsed.data;
  // Never pass drafts along for posts the AI marked as not relevant.
  if (!analysis.relevant) {
    return { relevant: false, lifeEvent: analysis.lifeEvent, reason: analysis.reason };
  }
  return analysis;
}

function invalidResponse(responseText: string | undefined): AnalysisError {
  console.error("Gemini returned an unexpected answer:", responseText);
  return new AnalysisError(
    "invalid_response",
    "The AI's answer for this post couldn't be read. Try again.",
  );
}

function toAnalysisError(error: unknown): AnalysisError {
  console.error("Gemini request failed", error);

  if (error instanceof ApiError) {
    if (error.status === 429) {
      return new AnalysisError(
        "quota",
        "The AI limit has been reached for now. You can still write your own message.",
      );
    }
    if (error.status === 503) {
      // Google's servers are overloaded. Temporary, and not a problem with our setup.
      return new AnalysisError(
        "busy",
        "The AI service is busy right now. Try again in a few minutes, or write your own message.",
      );
    }
    if (error.status === 400 || error.status === 401 || error.status === 403) {
      return new AnalysisError(
        "not_configured",
        "The AI key or model setting isn't valid. You can still write your own message.",
      );
    }
  }
  return new AnalysisError("failed", "The AI request failed. Try again in a moment.");
}
