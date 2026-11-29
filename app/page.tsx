"use client";

import { useState } from "react";
import PostCard from "@/components/PostCard";
import SearchBar, { type SearchParams } from "@/components/SearchBar";
import {
  emptyCard,
  hasOwnText,
  postKey,
  requestAnalysis,
  type AiState,
  type CardState,
} from "@/lib/cards";
import type { Post, SourceName } from "@/lib/sources/types";

export default function SearchPage() {
  const [posts, setPosts] = useState<Post[]>([]);
  // Drafts and AI results per card, keyed by postKey(post).
  const [cards, setCards] = useState<Record<string, CardState>>({});
  const [source, setSource] = useState<SourceName>("sample");
  const [lastSearch, setLastSearch] = useState<SearchParams | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function getCard(post: Post): CardState {
    return cards[postKey(post)] ?? emptyCard;
  }

  // Updates one card. Uses the latest state, so several AI calls finishing at once don't clash.
  function updateCard(post: Post, change: (card: CardState) => CardState) {
    const key = postKey(post);
    setCards((previous) => ({ ...previous, [key]: change(previous[key] ?? emptyCard) }));
  }

  // Runs the AI on one post. "replace" overwrites the drafts; "keep-own-text" leaves
  // text the agent wrote alone and only adds the AI result.
  async function analyze(post: Post, mode: "replace" | "keep-own-text"): Promise<AiState> {
    updateCard(post, (card) => ({ ...card, ai: { status: "loading" } }));
    const ai = await requestAnalysis(post);

    updateCard(post, (card) => {
      if (ai.status !== "done" || !ai.analysis.relevant) return { ...card, ai };
      const keepText = mode === "keep-own-text" && hasOwnText(card);
      const aiDrafts = {
        public: ai.analysis.publicReply ?? "",
        private: ai.analysis.privateMessage ?? "",
      };
      return { ai, drafts: keepText ? card.drafts : aiDrafts };
    });
    return ai;
  }

  function handleSuggest(post: Post) {
    // The AI never silently replaces what the agent wrote.
    if (hasOwnText(getCard(post)) && !window.confirm("Replace your text with a new AI draft?")) {
      return;
    }
    analyze(post, "replace");
  }

  async function handleSearch(params: SearchParams) {
    setIsSearching(true);
    setError(null);
    setLastSearch(params);
    setCards({});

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
        setPosts(data.posts);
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
          <div className="flex flex-wrap items-baseline gap-2.5">
            <h2 className="text-lg font-semibold">
              {posts.length} {posts.length === 1 ? "result" : "results"}
            </h2>
            <span className="text-sm text-muted">
              {lastSearch.source === "sample" ? "Sample data" : "Bluesky"}
              {lastSearch.query && ` · "${lastSearch.query}"`}
            </span>
          </div>

          {posts.length === 0 ? (
            <EmptyResults query={lastSearch.query} />
          ) : (
            posts.map((post) => (
              <PostCard
                key={postKey(post)}
                post={post}
                card={getCard(post)}
                onDraftsChange={(drafts) => updateCard(post, (card) => ({ ...card, drafts }))}
                onSuggest={() => handleSuggest(post)}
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
