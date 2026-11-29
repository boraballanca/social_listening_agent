import type { MessageType } from "@/lib/cards";
import type { Post } from "@/lib/sources/types";
import type { MessageSource, Status } from "@/lib/status";

// One saved outreach entry, as the browser receives it (dates are ISO strings).
// There is at most one per post.
export interface OutreachRecord {
  postKey: string;
  authorKey: string;
  post: Post;
  // Life event from the AI analysis; "none" if the AI said not relevant, missing if no AI was used.
  lifeEvent?: string;
  messageType: MessageType;
  message: string;
  messageSource: MessageSource;
  status: Status;
  createdAt: string;
  updatedAt: string;
}
