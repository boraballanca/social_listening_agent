import type { Analysis } from "@/lib/ai/schema";
import type { OutreachRecord } from "@/lib/outreach";
import type { Post } from "@/lib/sources/types";
import type { MessageSource, Status } from "@/lib/status";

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
  // The message type currently shown; this is the one that gets saved.
  messageType: MessageType;
  ai: AiState;
  saving: boolean;
  saveError: string | null;
}

export const emptyCard: CardState = {
  drafts: { public: "", private: "" },
  messageType: "public",
  ai: { status: "idle" },
  saving: false,
  saveError: null,
};

// The card a search result starts with: the saved AI result and saved message, if any.
export function initialCard(analysis?: Analysis, record?: OutreachRecord): CardState {
  const card: CardState = { ...emptyCard };
  if (analysis) {
    card.ai = { status: "done", analysis };
    card.drafts = { public: analysis.publicReply ?? "", private: analysis.privateMessage ?? "" };
  }
  if (record) {
    card.messageType = record.messageType;
    card.drafts = { ...card.drafts, [record.messageType]: record.message };
  }
  return card;
}

function aiDraft(card: CardState, type: MessageType): string | undefined {
  if (card.ai.status !== "done") return undefined;
  return type === "public" ? card.ai.analysis.publicReply : card.ai.analysis.privateMessage;
}

// True if the agent typed or edited text that an AI draft would overwrite.
// Untouched AI drafts don't count, so Regenerate doesn't ask for no reason.
export function hasOwnText(card: CardState): boolean {
  const isOwn = (type: MessageType) => {
    const text = card.drafts[type];
    return text.trim() !== "" && text !== aiDraft(card, type);
  };
  return isOwn("public") || isOwn("private");
}

// Who wrote the message currently shown: the agent, the AI, or the AI then the agent.
export function messageSourceOf(card: CardState): MessageSource {
  const draft = aiDraft(card, card.messageType);
  if (!draft) return "manual";
  return card.drafts[card.messageType] === draft ? "ai" : "ai_edited";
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

// Saves the shown message with a new status. Resolves to the saved record or an error message.
export async function requestSave(
  post: Post,
  card: CardState,
  status: Status,
): Promise<{ record: OutreachRecord } | { error: string }> {
  try {
    const response = await fetch("/api/outreach", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        post,
        status,
        messageType: card.messageType,
        message: card.drafts[card.messageType],
        messageSource: messageSourceOf(card),
        lifeEvent: card.ai.status === "done" ? card.ai.analysis.lifeEvent : undefined,
      }),
    });
    const data = await response.json();
    return response.ok ? { record: data.record } : { error: data.error ?? "Could not save." };
  } catch {
    return { error: "Could not reach the server. Check your connection and try again." };
  }
}
