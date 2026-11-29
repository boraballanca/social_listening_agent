import type { Post } from "@/lib/sources/types";

// A post id is only unique per platform, so the key includes both.
export function postKey(post: Post): string {
  return `${post.platform}-${post.id}`;
}

// Identifies a person across posts, used to warn before contacting them twice.
export function authorKey(post: Pick<Post, "platform" | "authorHandle">): string {
  return `${post.platform}:${post.authorHandle.toLowerCase()}`;
}
