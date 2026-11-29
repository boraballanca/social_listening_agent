"use client";

import { useRef, useState } from "react";
import Badge from "./Badge";
import Button from "./Button";
import { messageSourceOf, type CardState, type MessageType } from "@/lib/cards";
import { timeAgo } from "@/lib/format";
import { getLifeEvent } from "@/lib/lifeEvents";
import type { OutreachRecord } from "@/lib/outreach";
import { statusDetails, type MessageSource, type Status } from "@/lib/status";

const typeLabels: Record<MessageType, string> = {
  public: "Public reply",
  private: "Private message",
};

const sourceLabels: Record<MessageSource, string> = {
  manual: "Written by you",
  ai: "AI draft",
  ai_edited: "AI draft · edited by you",
};

interface MessageComposerProps {
  card: CardState;
  record?: OutreachRecord; // the saved entry, if the agent saved this post before
  onCardChange: (change: Partial<CardState>) => void;
  onSuggest: () => void;
  onStatusChange: (status: Status) => void;
}

export default function MessageComposer(props: MessageComposerProps) {
  const { card, record, onCardChange, onSuggest, onStatusChange } = props;
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  // For "Not relevant" posts the message box is hidden until the agent asks for it.
  const [writeAnyway, setWriteAnyway] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { ai, drafts, messageType } = card;
  const text = drafts[messageType];
  const analysis = ai.status === "done" ? ai.analysis : null;
  const isNotRelevant = analysis !== null && !analysis.relevant;
  const lifeEvent = analysis ? getLifeEvent(analysis.lifeEvent) : undefined;

  const status = record?.status;
  // Approved, sent and dismissed messages can't be edited; "Edit" or "Restore" unlocks them.
  const isLocked = status !== undefined && status !== "drafted";
  const hasUnsavedChanges =
    record !== undefined && (record.messageType !== messageType || record.message !== text);
  const isBusy = card.saving || ai.status === "loading";
  const isEmpty = text.trim() === "";

  function handleTextChange(value: string) {
    onCardChange({ drafts: { ...drafts, [messageType]: value } });
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopyState("copied");
    } catch {
      // Some browsers block the Clipboard API (no permission, not HTTPS, embedded frames).
      // Fallback: select the text box and use the older copy command.
      textareaRef.current?.select();
      const copied = document.execCommand("copy");
      setCopyState(copied ? "copied" : "failed");
    }
    // Reset the button label after two seconds.
    setTimeout(() => setCopyState("idle"), 2000);
  }

  // Not relevant: show the AI's reason instead of a message box, unless the agent
  // asks to write anyway or already saved a message for this post.
  if (isNotRelevant && !writeAnyway && (!record || status === "dismissed")) {
    return (
      <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-3.5 border-t border-[#EFEFEB] p-5 md:border-l md:border-t-0">
        <div className="flex justify-end">
          <SaveStatus record={record} hasUnsavedChanges={false} />
        </div>
        <div className="flex flex-col gap-2.5 rounded-xl border border-dashed border-line-strong bg-surface p-4">
          <Badge className="self-start bg-[#EDEDEA] text-[#3D3D45]">Not relevant</Badge>
          <p className="text-sm leading-relaxed text-[#3D3D45]">
            {analysis.reason} No message was written.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" onClick={() => setWriteAnyway(true)} disabled={isLocked}>
            Write a message anyway
          </Button>
          <div className="ml-auto flex gap-2">
            {status === "dismissed" ? (
              <Button onClick={() => onStatusChange("drafted")} disabled={card.saving}>
                Restore
              </Button>
            ) : (
              <Button onClick={() => onStatusChange("dismissed")} disabled={card.saving}>
                Dismiss
              </Button>
            )}
          </div>
        </div>
        {card.saveError && <SaveErrorNote message={card.saveError} />}
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-3.5 border-t border-[#EFEFEB] p-5 md:border-l md:border-t-0">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div role="group" aria-label="Message type" className="inline-flex rounded-lg bg-subtle p-[3px]">
          {(["public", "private"] as MessageType[]).map((type) => {
            const isSelected = type === messageType;
            return (
              <button
                key={type}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onCardChange({ messageType: type })}
                disabled={isLocked}
                className={
                  isSelected
                    ? "rounded-md bg-surface px-3 py-2 text-[13px] font-medium shadow-sm"
                    : "rounded-md px-3 py-2 text-[13px] font-medium text-ink-soft hover:text-ink disabled:cursor-not-allowed disabled:hover:text-ink-soft"
                }
              >
                {typeLabels[type]}
              </button>
            );
          })}
        </div>
        <SaveStatus record={record} hasUnsavedChanges={hasUnsavedChanges} />
      </div>

      {analysis?.relevant && lifeEvent && (
        <div className="flex flex-wrap items-start gap-2.5">
          <Badge className={lifeEvent.className}>{lifeEvent.label}</Badge>
          <span className="flex-[1_1_200px] text-[13px] leading-relaxed text-muted">
            {analysis.reason}
          </span>
        </div>
      )}

      {ai.status === "error" && <AiErrorNote message={ai.message} code={ai.code} />}

      {ai.status === "loading" ? (
        <div aria-label="Writing a draft" className="flex animate-pulse flex-col gap-2.5 rounded-lg border border-line-strong bg-[#FBFBFA] p-3.5">
          <div className="h-2.5 rounded bg-subtle" />
          <div className="h-2.5 w-11/12 rounded bg-subtle" />
          <div className="h-2.5 w-1/2 rounded bg-subtle" />
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          aria-label={typeLabels[messageType]}
          rows={4}
          value={text}
          readOnly={isLocked}
          onChange={(event) => handleTextChange(event.target.value)}
          placeholder={
            messageType === "public"
              ? "Write a short, warm public reply (1–2 sentences), or let AI suggest one."
              : "Write a personal private message (2–4 sentences), or let AI suggest one."
          }
          className="w-full resize-y rounded-lg border border-line-strong bg-surface p-3 read-only:bg-[#FBFBFA] text-sm leading-relaxed focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
        />
      )}

      <div className="flex items-center justify-between text-xs text-muted">
        <span>{isEmpty ? "" : sourceLabels[messageSourceOf(card)]}</span>
        <span>{text.length} characters</span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {!isLocked && (
          <Button onClick={onSuggest} disabled={isBusy}>
            {ai.status === "done" ? <RefreshIcon /> : <SparkleIcon />}
            {ai.status === "loading"
              ? "Suggesting…"
              : ai.status === "done"
                ? "Regenerate"
                : ai.status === "error"
                  ? "Try AI again"
                  : "Suggest with AI"}
          </Button>
        )}
        <Button onClick={handleCopy} disabled={isEmpty || ai.status === "loading"}>
          <CopyIcon />
          {copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy failed" : "Copy"}
        </Button>

        <div className="ml-auto flex flex-wrap gap-2">
          <StatusButtons
            status={status}
            canSaveDraft={!isEmpty && (record === undefined || hasUnsavedChanges)}
            canApprove={!isEmpty}
            disabled={isBusy}
            onStatusChange={onStatusChange}
          />
        </div>
      </div>

      {status === "sent_manually" && (
        <p className="text-xs text-muted">Marked as sent by you. This app never posts or sends messages.</p>
      )}
      {card.saveError && <SaveErrorNote message={card.saveError} />}
    </div>
  );
}

interface StatusButtonsProps {
  status: Status | undefined;
  canSaveDraft: boolean;
  canApprove: boolean;
  disabled: boolean;
  onStatusChange: (status: Status) => void;
}

// The buttons follow the status rules in lib/status.ts:
// drafted → approved → sent manually, dismiss from anywhere except sent.
function StatusButtons({ status, canSaveDraft, canApprove, disabled, onStatusChange }: StatusButtonsProps) {
  if (status === "sent_manually") return null;

  if (status === "dismissed") {
    return (
      <Button onClick={() => onStatusChange("drafted")} disabled={disabled}>
        Restore
      </Button>
    );
  }

  const dismiss = (
    <Button variant="ghost" onClick={() => onStatusChange("dismissed")} disabled={disabled}>
      Dismiss
    </Button>
  );

  if (status === "approved") {
    return (
      <>
        {dismiss}
        <Button onClick={() => onStatusChange("drafted")} disabled={disabled}>
          Edit
        </Button>
        <Button variant="primary" onClick={() => onStatusChange("sent_manually")} disabled={disabled}>
          Mark as sent manually
        </Button>
      </>
    );
  }

  // Not saved yet, or a saved draft.
  return (
    <>
      {dismiss}
      <Button onClick={() => onStatusChange("drafted")} disabled={disabled || !canSaveDraft}>
        Save draft
      </Button>
      <Button variant="primary" onClick={() => onStatusChange("approved")} disabled={disabled || !canApprove}>
        Approve
      </Button>
    </>
  );
}

// "Not saved", or the saved status and when it last changed.
function SaveStatus({ record, hasUnsavedChanges }: { record?: OutreachRecord; hasUnsavedChanges: boolean }) {
  if (!record) {
    return <Badge className="bg-subtle text-ink-soft">Not saved</Badge>;
  }
  const details = statusDetails[record.status];
  return (
    <span className="flex items-center gap-2 text-xs text-muted">
      {hasUnsavedChanges ? "Unsaved changes" : timeAgo(record.updatedAt)}
      <Badge className={details.className}>{details.label}</Badge>
    </span>
  );
}

function SaveErrorNote({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-lg border border-[#F3CFC9] bg-[#FDF0EE] px-3 py-2.5 text-[13px] text-[#5C2019]">
      {message}
    </p>
  );
}

// Amber when AI is unavailable (manual writing still works), red when one answer failed.
function AiErrorNote({ message, code }: { message: string; code: string }) {
  const isUnavailable = code === "not_configured" || code === "quota" || code === "rate_limited";
  return (
    <div
      role="alert"
      className={
        isUnavailable
          ? "rounded-lg border border-[#F2DDB0] bg-[#FFF7E8] px-3 py-2.5 text-[13px] leading-snug text-[#6E4A00]"
          : "rounded-lg border border-[#F3CFC9] bg-[#FDF0EE] px-3 py-2.5 text-[13px] leading-snug text-[#5C2019]"
      }
    >
      {message}
    </div>
  );
}

function SparkleIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M3 12a9 9 0 0 1 15.5-6.3L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.3L3 16M3 21v-5h5" />
    </svg>
  );
}

function CopyIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h8" />
    </svg>
  );
}
