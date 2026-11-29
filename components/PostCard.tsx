import Badge from "./Badge";
import MessageComposer from "./MessageComposer";
import type { CardState } from "@/lib/cards";
import { initials, timeAgo } from "@/lib/format";
import type { OutreachRecord } from "@/lib/outreach";
import type { Post } from "@/lib/sources/types";
import type { Status } from "@/lib/status";

const platformBadge: Record<Post["platform"], { label: string; className: string }> = {
  bluesky: { label: "Bluesky", className: "bg-[#E8EEFB] text-accent-dark" },
  reddit: { label: "Reddit", className: "bg-[#FDEEE6] text-[#9A3B0F]" },
  x: { label: "X", className: "bg-[#EDEDED] text-[#222226]" },
};

interface PostCardProps {
  post: Post;
  card: CardState;
  record?: OutreachRecord;
  onCardChange: (change: Partial<CardState>) => void;
  onSuggest: () => void;
  onStatusChange: (status: Status) => void;
}

export default function PostCard({ post, card, record, onCardChange, onSuggest, onStatusChange }: PostCardProps) {
  const platform = platformBadge[post.platform];
  const displayName = post.authorName ?? post.authorHandle;
  const isMuted =
    (card.ai.status === "done" && !card.ai.analysis.relevant) || record?.status === "dismissed";

  return (
    <article
      className={`flex flex-wrap rounded-xl border border-line ${isMuted ? "bg-[#FAFAF8]" : "bg-surface"}`}
    >
      {/* Left: the original post */}
      <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-3.5 p-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#E8EEFB] text-sm font-semibold text-accent">
            {initials(displayName)}
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-sm font-semibold">{displayName}</span>
            <span className="text-[13px] text-muted">
              {post.authorHandle} · {timeAgo(post.createdAt)}
            </span>
          </div>
          <div className="ml-auto flex gap-1.5">
            <Badge className={platform.className}>{platform.label}</Badge>
            {post.isSample && (
              <Badge className="border border-dashed border-[#E3B640] bg-[#FFF4D6] text-[#7A5300]">
                Sample
              </Badge>
            )}
          </div>
        </div>

        <p className={`whitespace-pre-line text-[15px] leading-relaxed ${isMuted ? "text-ink-soft" : ""}`}>
          {post.text}
        </p>

        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-auto inline-flex items-center gap-1.5 self-start text-sm font-medium text-accent hover:text-accent-dark"
        >
          Open original post
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M7 17 17 7M8 7h9v9" />
          </svg>
        </a>
      </div>

      {/* Right: where the agent writes the message */}
      <MessageComposer
        card={card}
        record={record}
        onCardChange={onCardChange}
        onSuggest={onSuggest}
        onStatusChange={onStatusChange}
      />
    </article>
  );
}
