// Turns "new baby, #NewHome , " into ["new baby", "#newhome"].
// The "#" is kept because Bluesky treats "#newhome" (the hashtag) differently from "newhome".
export function parseKeywords(query: string): string[] {
  return query
    .split(",")
    .map((keyword) => keyword.trim().toLowerCase())
    .filter((keyword) => keyword.length > 0 && keyword !== "#");
}
