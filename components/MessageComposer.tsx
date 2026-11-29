"use client";

import { useRef, useState } from "react";

export type MessageType = "public" | "private";

const typeLabels: Record<MessageType, string> = {
  public: "Public reply",
  private: "Private message",
};

export default function MessageComposer() {
  const [messageType, setMessageType] = useState<MessageType>("public");

  // One text per message type, so switching the toggle never loses what was typed.
  const [drafts, setDrafts] = useState<Record<MessageType, string>>({
    public: "",
    private: "",
  });

  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const text = drafts[messageType];

  function handleTextChange(value: string) {
    setDrafts({ ...drafts, [messageType]: value });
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

  return (
    <div className="flex min-w-0 flex-[1_1_440px] flex-col gap-3.5 border-t border-[#EFEFEB] p-5 md:border-l md:border-t-0">
      <div role="group" aria-label="Message type" className="inline-flex self-start rounded-lg bg-subtle p-[3px]">
        {(["public", "private"] as MessageType[]).map((type) => {
          const isSelected = type === messageType;
          return (
            <button
              key={type}
              type="button"
              aria-pressed={isSelected}
              onClick={() => setMessageType(type)}
              className={
                isSelected
                  ? "rounded-md bg-surface px-3 py-2 text-[13px] font-medium shadow-sm"
                  : "rounded-md px-3 py-2 text-[13px] font-medium text-ink-soft hover:text-ink"
              }
            >
              {typeLabels[type]}
            </button>
          );
        })}
      </div>

      <textarea
        ref={textareaRef}
        aria-label={typeLabels[messageType]}
        rows={4}
        value={text}
        onChange={(event) => handleTextChange(event.target.value)}
        placeholder={
          messageType === "public"
            ? "Write a short, warm public reply (1–2 sentences)."
            : "Write a personal private message (2–4 sentences)."
        }
        className="w-full resize-y rounded-lg border border-line-strong bg-surface p-3 text-sm leading-relaxed focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          disabled={text.trim() === ""}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-surface px-3.5 text-sm font-medium hover:bg-subtle disabled:cursor-not-allowed disabled:border-line disabled:bg-subtle disabled:text-[#8A8A90]"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <rect x="9" y="9" width="11" height="11" rx="2" />
            <path d="M5 15V5a2 2 0 0 1 2-2h8" />
          </svg>
          {copyState === "copied" ? "Copied" : copyState === "failed" ? "Copy failed" : "Copy"}
        </button>
        <span className="ml-auto text-xs text-muted">{text.length} characters</span>
      </div>
    </div>
  );
}
