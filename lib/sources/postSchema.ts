import { z } from "zod";

// A Post sent back to our API by the browser. Checked again because anything
// from the browser can be changed by the user.
export const postSchema = z.object({
  id: z.string().max(500),
  platform: z.enum(["bluesky", "reddit", "x"]),
  isSample: z.boolean(),
  authorHandle: z.string().max(300),
  authorName: z.string().max(300).optional(),
  text: z.string().max(5000),
  url: z.url().max(1000),
  createdAt: z.string().max(100),
});
