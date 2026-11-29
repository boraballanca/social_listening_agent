// "3 hours ago", "2 days ago" etc. Small enough that a date library isn't worth adding.
export function timeAgo(isoDate: string): string {
  const seconds = Math.round((new Date(isoDate).getTime() - Date.now()) / 1000);
  const format = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

  const units: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 60 * 60 * 24 * 365],
    ["month", 60 * 60 * 24 * 30],
    ["day", 60 * 60 * 24],
    ["hour", 60 * 60],
    ["minute", 60],
  ];

  for (const [unit, secondsInUnit] of units) {
    if (Math.abs(seconds) >= secondsInUnit) {
      return format.format(Math.round(seconds / secondsInUnit), unit);
    }
  }
  return "just now";
}

// "Maya L." -> "ML", used for the avatar circle.
export function initials(name: string): string {
  return name
    .replace(/[@#]/g, "")
    .split(/[\s._]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}
