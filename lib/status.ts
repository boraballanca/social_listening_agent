// Outreach statuses and the rules for moving between them.
// Used by the cards (to show the right buttons) and by the server (to reject bad changes).

export const statuses = ["drafted", "approved", "sent_manually", "dismissed"] as const;
export type Status = (typeof statuses)[number];

// "manual" = typed by the agent, "ai" = AI draft unchanged, "ai_edited" = AI draft the agent changed.
export const messageSources = ["manual", "ai", "ai_edited"] as const;
export type MessageSource = (typeof messageSources)[number];

export const statusDetails: Record<Status, { label: string; className: string }> = {
  drafted: { label: "Drafted", className: "bg-subtle text-[#3D3D45]" },
  approved: { label: "Approved", className: "bg-[#E4F3EA] text-[#17663E]" },
  sent_manually: { label: "Sent manually", className: "bg-[#E6EEFB] text-accent-dark" },
  dismissed: { label: "Dismissed", className: "bg-subtle text-muted line-through" },
};

// Where each status may go next. `null` means the post has not been saved yet.
//  - "Sent manually" only after "Approved", and it is final.
//  - "Dismissed" from anywhere except sent; it can be restored to a draft.
//  - "Approved" can go back to "Drafted" if the agent wants to edit the text.
const allowedNext: Record<Status | "new", Status[]> = {
  new: ["drafted", "approved", "dismissed"],
  drafted: ["drafted", "approved", "dismissed"],
  approved: ["drafted", "sent_manually", "dismissed"],
  sent_manually: [],
  dismissed: ["drafted"],
};

export function canChangeStatus(from: Status | null, to: Status): boolean {
  return allowedNext[from ?? "new"].includes(to);
}
