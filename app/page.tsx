"use client";

import { useState } from "react";
import PostCard from "@/components/PostCard";
import ResultsToolbar from "@/components/ResultsToolbar";
import SearchBar, { type SearchParams } from "@/components/SearchBar";
import type { Analysis } from "@/lib/ai/schema";
import {
  emptyCard,
  hasOwnText,
  initialCard,
  requestAnalysis,
  requestSave,
  type AiState,
  type CardState,
} from "@/lib/cards";
import { runWithLimit } from "@/lib/concurrency";
import { authorKey, postKey } from "@/lib/keys";
import type { OutreachRecord } from "@/lib/outreach";
import type { Post, SourceName } from "@/lib/sources/types";
import type { Status } from "@/lib/status";

const MAX_ANALYZE_ALL = 10;
const ANALYZE_CONCURRENCY = 2;
// AI errors that will repeat for every post, so Analyze all stops early.
const stopCodes = ["quota", "not_configured", "rate_limited", "busy"];

export default function SearchPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  // Drafts and AI results per card, keyed by postKey(post).
  const [cards, setCards] = useState<Record<string, CardState>>({});
  // Saved outreach entries for these posts and their authors, keyed by postKey.
  const [records, setRecords] = useState<Record<string, OutreachRecord>>({});
  const [source, setSource] = useState<SourceName>("sample");
  const [lastSearch, setLastSearch] = useState<SearchParams | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [hideNotRelevant, setHideNotRelevant] = useState(false);

  function isNotRelevant(post: Post): boolean {
    const ai = getCard(post).ai;
    return ai.status === "done" && !ai.analysis.relevant;
  }

  const visiblePosts = hideNotRelevant ? posts.filter((post) => !isNotRelevant(post)) : posts;

  function getCard(post: Post): CardState {
    return cards[postKey(post)] ?? emptyCard;
  }

  // Other saved entries for the same author (not dismissed), newest first.
  // Shown on the card so two agents don't contact the same person twice.
  function otherContacts(post: Post): OutreachRecord[] {
    return Object.values(records)
      .filter(
        (record) =>
          record.authorKey === authorKey(post) &&
          record.postKey !== postKey(post) &&
          record.status !== "dismissed",
      )
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  // Updates one card. Uses the latest state, so several AI calls finishing at once don't clash.
  function updateCard(post: Post, change: (card: CardState) => CardState) {
    const key = postKey(post);
    setCards((previous) => ({ ...previous, [key]: change(previous[key] ?? emptyCard) }));
  }

  // Runs the AI on one post. "replace" overwrites the drafts; "keep-own-text" leaves
  // text the agent wrote alone and only adds the AI result.
  async function analyze(post: Post, mode: "replace" | "keep-own-text"): Promise<AiState> {
    // Regenerate (a card that already has a result) must skip the saved analysis.
    const refresh = getCard(post).ai.status === "done";
    updateCard(post, (card) => ({ ...card, ai: { status: "loading" } }));
    const ai = await requestAnalysis(post, refresh);

    updateCard(post, (card) => {
      if (ai.status !== "done" || !ai.analysis.relevant) return { ...card, ai };
      const keepText = mode === "keep-own-text" && hasOwnText(card);
      const aiDrafts = {
        public: ai.analysis.publicReply ?? "",
        private: ai.analysis.privateMessage ?? "",
      };
      return { ...card, ai, drafts: keepText ? card.drafts : aiDrafts };
    });
    return ai;
  }

  // Analyzes posts that have no AI result yet: at most 10 per click, 2 at a time,
  // because the free Gemini tier allows only a few requests per minute.
  // Posts with no AI result yet (never analyzed, or the last try failed).
  const notAnalyzed = posts.filter((post) => {
    const status = getCard(post).ai.status;
    return status === "idle" || status === "error";
  });

  async function handleAnalyzeAll() {
    const todo = notAnalyzed.slice(0, MAX_ANALYZE_ALL);
    if (todo.length === 0) return;

    let done = 0;
    let stop = false; // set when the AI is unavailable, so we don't keep failing
    setProgress({ done, total: todo.length });

    await runWithLimit(todo, ANALYZE_CONCURRENCY, async (post) => {
      if (!stop) {
        const ai = await analyze(post, "keep-own-text");
        if (ai.status === "error" && stopCodes.includes(ai.code)) {
          stop = true;
        }
      }
      done++;
      setProgress({ done, total: todo.length });
    });

    setProgress(null);
  }

  function handleSuggest(post: Post) {
    // The AI never silently replaces what the agent wrote.
    if (hasOwnText(getCard(post)) && !window.confirm("Replace your text with a new AI draft?")) {
      return;
    }
    analyze(post, "replace");
  }

  // Approve, Dismiss, Mark as sent manually, Save draft, Edit, Restore.
  // The server checks the status rules again and saves the entry.
  async function handleStatusChange(post: Post, status: Status) {
    updateCard(post, (card) => ({ ...card, saving: true, saveError: null }));
    const result = await requestSave(post, getCard(post), status);

    if ("error" in result) {
      updateCard(post, (card) => ({ ...card, saving: false, saveError: result.error }));
      return;
    }
    setRecords((previous) => ({ ...previous, [postKey(post)]: result.record }));
    updateCard(post, (card) => ({ ...card, saving: false }));
  }

  async function handleSearch(params: SearchParams) {
    setIsSearching(true);
    setError(null);
    setLastSearch(params);
    setCards({});
    setRecords({});

    try {
      const response = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(params),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(data.error ?? "Search failed. Please try again.");
        setPosts([]);
      } else {
        const found: Post[] = data.posts;
        const analyses: Record<string, Analysis> = data.analyses ?? {};
        const saved: OutreachRecord[] = data.records ?? [];
        const savedByKey = Object.fromEntries(saved.map((record) => [record.postKey, record]));

        setPosts(found);
        setRecords(savedByKey);
        // Cards start with what was saved before: AI results and saved messages.
        setCards(
          Object.fromEntries(
            found.map((post) => {
              const key = postKey(post);
              return [key, initialCard(analyses[key], savedByKey[key])];
            }),
          ),
        );
      }
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setIsSearching(false);
    }
  }

  return (
    <>
      <div
        role="note"
        className="flex items-center gap-2.5 rounded-xl border border-[#CFDCF7] bg-accent-soft px-4 py-3 text-sm text-accent-dark"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5M12 8h.01" />
        </svg>
        Messages are never sent from this app. Copy and send them yourself after review.
      </div>

      <SearchBar
        isSearching={isSearching}
        onSearch={handleSearch}
        source={source}
        onSourceChange={setSource}
      />

      {error && lastSearch && (
        <SearchError
          message={error}
          showSampleButton={lastSearch.source === "bluesky"}
          onUseSample={() => {
            setSource("sample");
            handleSearch({ ...lastSearch, source: "sample" });
          }}
          onRetry={() => handleSearch(lastSearch)}
        />
      )}

      {isSearching && <LoadingCards />}

      {!isSearching && lastSearch && !error && (
        <>
          <ResultsToolbar
            resultCount={posts.length}
            sourceLabel={lastSearch.source === "sample" ? "Sample data" : "Bluesky"}
            query={lastSearch.query}
            hiddenCount={posts.length - visiblePosts.length}
            hideNotRelevant={hideNotRelevant}
            onHideNotRelevantChange={setHideNotRelevant}
            progress={progress}
            notAnalyzedCount={notAnalyzed.length}
            batchSize={MAX_ANALYZE_ALL}
            onAnalyzeAll={handleAnalyzeAll}
          />

          {posts.length === 0 ? (
            <EmptyResults query={lastSearch.query} />
          ) : (
            visiblePosts.map((post) => (
              <PostCard
                key={postKey(post)}
                post={post}
                card={getCard(post)}
                record={records[postKey(post)]}
                otherContacts={otherContacts(post)}
                onCardChange={(change) => updateCard(post, (card) => ({ ...card, ...change }))}
                onSuggest={() => handleSuggest(post)}
                onStatusChange={(status) => handleStatusChange(post, status)}
              />
            ))
          )}
        </>
      )}
    </>
  );
}

interface SearchErrorProps {
  message: string;
  showSampleButton: boolean;
  onUseSample: () => void;
  onRetry: () => void;
}

function SearchError({ message, showSampleButton, onUseSample, onRetry }: SearchErrorProps) {
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-xl border border-[#F3CFC9] bg-[#FDF0EE] p-4">
      <p className="text-sm leading-relaxed text-[#5C2019]">{message}</p>
      <div className="flex flex-wrap gap-2">
        {showSampleButton && (
          <button
            type="button"
            onClick={onUseSample}
            className="h-10 rounded-lg bg-accent px-3.5 text-sm font-medium text-white hover:bg-accent-dark"
          >
            Use sample data
          </button>
        )}
        <button
          type="button"
          onClick={onRetry}
          className="h-10 rounded-lg border border-line-strong bg-surface px-3.5 text-sm font-medium hover:bg-subtle"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

function LoadingCards() {
  return (
    <div className="flex flex-col gap-4" aria-label="Loading results">
      {[1, 2, 3].map((n) => (
        <div key={n} className="flex animate-pulse flex-col gap-3 rounded-xl border border-line bg-surface p-5">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-full bg-subtle" />
            <div className="h-3 w-40 rounded bg-subtle" />
          </div>
          <div className="h-2.5 rounded bg-subtle" />
          <div className="h-2.5 w-4/5 rounded bg-subtle" />
        </div>
      ))}
    </div>
  );
}

function EmptyResults({ query }: { query: string }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-surface p-10 text-center">
      <h3 className="text-base font-semibold">No posts found</h3>
      <p className="max-w-sm text-sm leading-relaxed text-muted">
        Nothing matched &quot;{query}&quot;. Try broader words like &quot;new house&quot; or
        &quot;just moved&quot;.
      </p>
    </div>
  );
}
