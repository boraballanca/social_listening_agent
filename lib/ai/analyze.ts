import { ApiError, GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { buildPostPrompt, SYSTEM_PROMPT } from "./prompt";
import { analysisSchema, type Analysis } from "./schema";
import type { Post } from "@/lib/sources/types";

// This is the only file that knows we use Gemini. Switching providers means changing this file.

// Flash-Lite: answered in about a second on Dec 1 while the bigger Flash models were
// overloaded or timing out on the free tier, and it passed the tricky-post check.
const DEFAULT_MODEL = "gemini-3.5-flash-lite";
// Used once when the main model is overloaded (503).
const DEFAULT_FALLBACK_MODEL = "gemini-3.6-flash";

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
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        // The SDK's default retries up to 5 times with waits of up to a minute, which
        // made one busy post take minutes. One quick retry, then our fallback model.
        // 429 (quota) is not retried: retrying would only use up more free quota.
        retryOptions: { attempts: 2, maxDelay: 2, httpStatusCodes: [500, 502, 503, 504] },
        timeout: 20_000, // milliseconds per request
      },
    });
  }
  return client;
}

export async function analyzePost(post: Post): Promise<Analysis> {
  const ai = getClient();

  const mainModel = process.env.LLM_MODEL || DEFAULT_MODEL;
  const fallbackModel = process.env.LLM_FALLBACK_MODEL || DEFAULT_FALLBACK_MODEL;

  let responseText: string | undefined;
  try {
    responseText = await generate(ai, mainModel, post);
  } catch (error) {
    // Busy main model: try the fallback model once before giving up.
    if (!isOverloaded(error) || fallbackModel === mainModel) throw toAnalysisError(error);
    console.warn(`${mainModel} is busy, trying ${fallbackModel}`);
    try {
      responseText = await generate(ai, fallbackModel, post);
    } catch (fallbackError) {
      throw toAnalysisError(fallbackError);
    }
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
    // Always "none" so the "Not relevant" filter on the Outreach page finds them all.
    return { relevant: false, lifeEvent: "none", reason: analysis.reason };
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

async function generate(ai: GoogleGenAI, model: string, post: Post) {
  const response = await ai.models.generateContent({
    model,
    contents: buildPostPrompt(post),
    config: {
      systemInstruction: SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseJsonSchema,
    },
  });
  return response.text;
}

function isOverloaded(error: unknown) {
  return error instanceof ApiError && error.status === 503;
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
