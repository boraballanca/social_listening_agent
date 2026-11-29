// The single list of life events the app knows about.
// To add one (e.g. "marriage"): add its key here and an entry in `lifeEventDetails`.
// The prompt, the AI response validation and the tags all read from this file.
export const lifeEventKeys = ["new_baby", "new_home", "loss_of_parent", "new_business"] as const;

export type LifeEventKey = (typeof lifeEventKeys)[number];

interface LifeEventDetails {
  label: string; // shown on the tag
  toneHint: string; // added to the AI prompt
  className: string; // tag colors (Tailwind classes)
}

export const lifeEventDetails: Record<LifeEventKey, LifeEventDetails> = {
  new_baby: {
    label: "New baby",
    toneHint: "Celebratory and warm.",
    className: "bg-[#FBEAF0] text-[#9A2456]",
  },
  new_home: {
    label: "New home",
    toneHint: "Celebratory and warm.",
    className: "bg-[#E6EEFB] text-[#163C96]",
  },
  loss_of_parent: {
    label: "Loss of a parent",
    toneHint:
      "Short, kind and sincere. No questions that push for details, no offers, no selling.",
    className: "bg-[#EFEDF6] text-[#4E4775]",
  },
  new_business: {
    label: "New business",
    toneHint: "Celebratory and encouraging.",
    className: "bg-[#FCF0DC] text-[#7A4A00]",
  },
};

// Looks up a life event by key. Returns undefined for "other", "none" or unknown keys.
export function getLifeEvent(key: string): LifeEventDetails | undefined {
  return lifeEventDetails[key as LifeEventKey];
}
