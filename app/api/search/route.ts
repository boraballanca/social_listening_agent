import { z } from "zod";
import { getAdapter } from "@/lib/sources";

// What the search bar sends. Anything else gets a 400.
const searchRequestSchema = z.object({
  query: z.string().max(200),
  source: z.enum(["sample"]),
  limit: z.number().int().min(1).max(25),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = searchRequestSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json({ error: "Invalid search request." }, { status: 400 });
  }

  const { query, source, limit } = parsed.data;

  try {
    const posts = await getAdapter(source).search(query, limit);
    return Response.json({ posts });
  } catch (error) {
    console.error("Search failed", error);
    return Response.json({ error: "Search failed. Please try again." }, { status: 500 });
  }
}
