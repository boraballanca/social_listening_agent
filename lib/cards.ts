import type { Analysis } from "@/lib/ai/schema";
import type { Post } from "@/lib/sources/types";

// Shared by the search page and the card components (browser side).

export type MessageType = "public" | "private";

// Where the AI part of a card is at.
export type AiState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; analysis: Analysis }
  | { status: "error"; message: string; code: string };

// Everything the page remembers about one result card.
export interface CardState {
  // One text per message type, so switching the toggle never loses what was typed.
  drafts: Record<MessageType, string>;
  ai: AiState;
}

export const emptyCard: CardState = {
  drafts: { public: "", private: "" },
  ai: { status: "idle" },
};

// True if the agent typed or edited text that an AI draft would overwrite.
// Untouched AI drafts don't count, so Regenerate doesn't ask for no reason.
export function hasOwnText(card: CardState): boolean {
  const analysis = card.ai.status === "done" ? card.ai.analysis : null;
  const isOwn = (text: string, aiDraft?: string) => text.trim() !== "" && text !== aiDraft;
  return (
    isOwn(card.drafts.public, analysis?.publicReply) ||
    isOwn(card.drafts.private, analysis?.privateMessage)
  );
}

// A card for a post the AI already analyzed (saved in the database): drafts filled in.
export function cardFromAnalysis(analysis: Analysis): CardState {
  return {
    drafts: { public: analysis.publicReply ?? "", private: analysis.privateMessage ?? "" },
    ai: { status: "done", analysis },
  };
}

// Asks our server to analyze one post. Always resolves to a "done" or "error" state.
// `refresh` skips the saved analysis (used by Regenerate).
export async function requestAnalysis(post: Post, refresh: boolean): Promise<AiState> {
  try {
    const response = await fetch("/api/analyze", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ posts: [post], refresh }),
    });
    const data = await response.json();
    const result = data.results?.[0];

    if (!response.ok || !result) {
      return { status: "error", message: "The AI request failed. Try again.", code: "failed" };
    }
    if (result.error) {
      return { status: "error", message: result.error, code: result.code };
    }
    return { status: "done", analysis: result.analysis };
  } catch {
    return {
      status: "error",
      message: "Could not reach the server. Check your connection and try again.",
      code: "failed",
    };
  }
}
