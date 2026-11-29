import { z } from "zod";
import { OutreachError, saveOutreach } from "@/lib/db/outreach";
import { postSchema } from "@/lib/sources/postSchema";
import { messageSources, statuses } from "@/lib/status";

// Saves a draft or changes its status. This only records what the agent did;
// the app never sends anything to any platform.
const saveRequestSchema = z.object({
  post: postSchema,
  status: z.enum(statuses),
  messageType: z.enum(["public", "private"]),
  message: z.string().max(5000),
  messageSource: z.enum(messageSources),
  lifeEvent: z.string().max(50).optional(),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = saveRequestSchema.safeParse(body);

  if (!parsed.success) {
    return Response.json({ error: "Invalid save request." }, { status: 400 });
  }

  try {
    const record = await saveOutreach(parsed.data);
    return Response.json({ record });
  } catch (error) {
    if (error instanceof OutreachError) {
      return Response.json({ error: error.userMessage }, { status: error.status });
    }
    console.error("Saving outreach failed", error);
    return Response.json({ error: "Could not save. Try again." }, { status: 500 });
  }
}
