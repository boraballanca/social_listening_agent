// The shape every data source returns, so the UI never cares where a post came from.
export interface Post {
  id: string; // unique per platform
  platform: "bluesky" | "reddit" | "x";
  isSample: boolean; // true for seeded data
  authorHandle: string;
  authorName?: string;
  text: string;
  url: string; // link to the original post
  createdAt: string; // ISO date
}

export interface SourceAdapter {
  search(query: string, limit: number): Promise<Post[]>;
}

// The sources a user can pick in the search bar.
export type SourceName = "sample" | "bluesky";

// Thrown by adapters when something goes wrong that the user should hear about.
// `userMessage` is safe to show in the UI; `status` is the HTTP status for our API.
export class SourceError extends Error {
  userMessage: string;
  status: number;

  constructor(userMessage: string, status: number) {
    super(userMessage);
    this.userMessage = userMessage;
    this.status = status;
  }
}
