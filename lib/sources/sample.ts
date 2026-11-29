import samplePosts from "@/data/sample-posts.json";
import { parseKeywords } from "./keywords";
import type { Post, SourceAdapter } from "./types";

// Each sample post also lists the search terms it should match. A real search
// engine matches on meaning ("arrived at 3am" -> "new baby"); plain text matching
// can't, so we list the terms by hand. They are not part of the Post shape.
interface SamplePost extends Post {
  keywords: string[];
}

function matches(post: SamplePost, keyword: string): boolean {
  // In sample data "#newhome" and "newhome" mean the same thing.
  const word = keyword.replace(/^#/, "");
  const text = post.text.toLowerCase();
  return text.includes(word) || post.keywords.includes(word);
}

export const sampleAdapter: SourceAdapter = {
  async search(query, limit) {
    const keywords = parseKeywords(query);
    const posts = samplePosts as SamplePost[];

    // No keywords: show everything, which is handy for demos.
    const found =
      keywords.length === 0
        ? posts
        : posts.filter((post) => keywords.some((keyword) => matches(post, keyword)));

    // Copy only the Post fields, so callers never see the helper keywords.
    return found.slice(0, limit).map((post) => ({
      id: post.id,
      platform: post.platform,
      isSample: post.isSample,
      authorHandle: post.authorHandle,
      authorName: post.authorName,
      text: post.text,
      url: post.url,
      createdAt: post.createdAt,
    }));
  },
};
