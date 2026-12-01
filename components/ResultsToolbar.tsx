import Button from "./Button";

interface ResultsToolbarProps {
  resultCount: number;
  sourceLabel: string;
  query: string;
  hiddenCount: number;
  hideNotRelevant: boolean;
  onHideNotRelevantChange: (hide: boolean) => void;
  // null when Analyze all is not running
  progress: { done: number; total: number } | null;
  notAnalyzedCount: number; // posts with no AI result yet
  batchSize: number; // most posts one click analyzes
  onAnalyzeAll: () => void;
}

export default function ResultsToolbar(props: ResultsToolbarProps) {
  const { progress, notAnalyzedCount, batchSize } = props;
  // One click analyzes at most batchSize posts, so the label says how many.
  const analyzeLabel =
    notAnalyzedCount === 0
      ? "All analyzed"
      : notAnalyzedCount <= batchSize
        ? `Analyze all (${notAnalyzedCount})`
        : `Analyze next ${batchSize} of ${notAnalyzedCount}`;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-baseline gap-2.5">
        <h2 className="text-lg font-semibold">
          {props.resultCount} {props.resultCount === 1 ? "result" : "results"}
        </h2>
        <span className="text-sm text-muted">
          {props.sourceLabel}
          {props.query && ` · "${props.query}"`}
          {props.hiddenCount > 0 && ` · ${props.hiddenCount} hidden`}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {progress && (
          <div className="flex items-center gap-2.5 text-[13px] text-ink-soft" aria-live="polite">
            <span>
              Analyzing {progress.done} of {progress.total}
            </span>
            <div className="h-1.5 w-28 overflow-hidden rounded-full bg-line">
              <div
                className="h-full bg-accent transition-all"
                style={{ width: `${(progress.done / progress.total) * 100}%` }}
              />
            </div>
          </div>
        )}

        <label className="flex h-10 items-center gap-2 px-1 text-sm">
          <input
            type="checkbox"
            checked={props.hideNotRelevant}
            onChange={(event) => props.onHideNotRelevantChange(event.target.checked)}
            className="h-4 w-4 accent-accent"
          />
          Hide not relevant
        </label>

        <Button
          onClick={props.onAnalyzeAll}
          disabled={progress !== null || notAnalyzedCount === 0}
          title={`Runs the AI on up to ${batchSize} posts per click, to stay within the free AI limits`}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
            <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
          </svg>
          {analyzeLabel}
        </Button>
      </div>
    </div>
  );
}
