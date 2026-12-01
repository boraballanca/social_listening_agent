"use client";

import { useState } from "react";
import type { SourceName } from "@/lib/sources/types";

export interface SearchParams {
  query: string;
  source: SourceName;
  limit: number;
}

interface SearchBarProps {
  isSearching: boolean;
  onSearch: (params: SearchParams) => void;
  // The source lives in the page, so the page can switch to sample data after a Bluesky error.
  source: SourceName;
  onSourceChange: (source: SourceName) => void;
}

const fieldClass =
  "h-[42px] w-full rounded-lg border border-line-strong bg-surface px-3 text-sm focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";

export default function SearchBar({
  isSearching,
  onSearch,
  source,
  onSourceChange,
}: SearchBarProps) {
  const [query, setQuery] = useState("new baby, #newhome, just bought a house");
  const [limit, setLimit] = useState(10);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault(); // stop the browser from reloading the page
    onSearch({ query, source, limit });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label="Search"
      className="flex flex-wrap items-start gap-4 rounded-xl border border-line bg-surface p-5"
    >
      <div className="flex min-w-0 flex-[999_1_380px] flex-col gap-2">
        <label htmlFor="query" className="text-[13px] font-medium text-ink-soft">
          Keywords or hashtags
        </label>
        <input
          id="query"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={fieldClass}
        />
        <span className="text-xs text-muted">Separate with commas</span>
      </div>

      <div className="flex flex-[1_1_200px] flex-col gap-2">
        <label htmlFor="source" className="text-[13px] font-medium text-ink-soft">
          Source
        </label>
        <select
          id="source"
          value={source}
          onChange={(event) => onSourceChange(event.target.value as SourceName)}
          className={fieldClass}
        >
          <option value="sample">Sample data</option>
          <option value="bluesky">Bluesky (live)</option>
        </select>
      </div>

      <div className="flex flex-[0_1_110px] flex-col gap-2">
        <label htmlFor="limit" className="text-[13px] font-medium text-ink-soft">
          Results
        </label>
        <select
          id="limit"
          value={limit}
          onChange={(event) => setLimit(Number(event.target.value))}
          className={fieldClass}
        >
          {/* Small on purpose: every post can cost one AI call on the free tier. */}
          <option value={5}>5</option>
          <option value={10}>10</option>
        </select>
      </div>

      {/* Spacer label keeps the button aligned with the inputs */}
      <div className="flex flex-col gap-2">
        <span className="text-[13px]" aria-hidden="true">&nbsp;</span>
        <button
          type="submit"
          disabled={isSearching}
          className="flex h-[42px] items-center gap-2 rounded-lg bg-accent px-5 text-sm font-medium text-white hover:bg-accent-dark disabled:opacity-60"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          {isSearching ? "Searching…" : "Search"}
        </button>
      </div>
    </form>
  );
}
