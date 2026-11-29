// Turns "new baby, #NewHome , " into ["new baby", "newhome"].
// Hashtags are matched without the "#", so "#newhome" and "newhome" behave the same.
export function parseKeywords(query: string): string[] {
  return query
    .split(",")
    .map((keyword) => keyword.trim().replace(/^#/, "").toLowerCase())
    .filter((keyword) => keyword.length > 0);
}
