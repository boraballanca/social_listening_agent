import Badge from "./Badge";
import MessageComposer from "./MessageComposer";
import type { CardState } from "@/lib/cards";
import { initials, timeAgo } from "@/lib/format";
import type { OutreachRecord } from "@/lib/outreach";
import type { Post } from "@/lib/sources/types";
import { statusDetails, type Status } from "@/lib/status";

const platformBadge: Record<Post["platform"], { label: string; className: string }> = {
  bluesky: { label: "Bluesky", className: "bg-[#E8EEFB] text-accent-dark" },
  reddit: { label: "Reddit", className: "bg-[#FDEEE6] text-[#9A3B0F]" },
  x: { label: "X", className: "bg-[#EDEDED] text-[#222226]" },
};

interface PostCardProps {
  post: Post;
  card: CardState;
  record?: OutreachRecord;
  otherContacts: OutreachRecord[]; // saved entries for other posts by the same author
  onCardChange: (change: Partial<CardState>) => void;
  onSuggest: () => void;
  onStatusChange: (status: Status) => void;
}

export default function PostCard(props: PostCardProps) {
  const { post, card, record, otherContacts, onCardChange, onSuggest, onStatusChange } = props;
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

        {otherContacts.length > 0 && (
          <DuplicateWarning contacts={otherContacts} handle={post.authorHandle} />
        )}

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

// Amber note: someone already has an outreach entry for this author.
function DuplicateWarning({ contacts, handle }: { contacts: OutreachRecord[]; handle: string }) {
  const latest = contacts[0]; // newest first
  const what = contacts.length === 1 ? "a message" : `${contacts.length} messages`;

  return (
    <div className="flex items-start gap-2 rounded-lg border border-[#F2DDB0] bg-[#FFF7E8] px-3 py-2.5 text-[13px] leading-snug text-[#6E4A00]">
      <svg className="mt-px shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M12 9v4M12 17h.01" />
        <path d="M10.3 3.9 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      </svg>
      <span>
        This author already has {what} in Outreach (latest: {statusDetails[latest.status].label.toLowerCase()},{" "}
        {timeAgo(latest.updatedAt)}).{" "}
        <a href={`/outreach?author=${encodeURIComponent(handle)}`} className="font-semibold underline">
          View in Outreach
        </a>
      </span>
    </div>
  );
}
