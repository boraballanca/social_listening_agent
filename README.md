# Social Listening Outreach Agent

Finds public posts from people sharing a life event (a new baby, a new home, the loss of a parent, a new business) and helps an outreach agent start a genuine conversation with them. The AI suggests a reply. A person reviews, edits and sends every message by hand.

**Live app:** https://social-listening-agent-smoky.vercel.app

> **Nothing is sent automatically.** The app only reads public posts through Bluesky's official API. It has no code that posts, replies or sends messages. The agent copies the message, sends it on the platform, and marks it as sent.

## What it does

1. **Search** by keywords or hashtags, separated by commas (`new baby, #newhome`). Choose Bluesky (live) or the built-in sample posts, and 5 or 10 results.
2. **AI check and drafts.** Gemini decides whether each post is about the author's own life event and writes a public reply and a private message in the post's language. The tone depends on the event: warm for good news, short and gentle for a loss, never a sales pitch. Ads, news, jokes and posts about other people are marked Not relevant.
3. **Review.** The agent edits the draft, then Save draft, Approve, Mark as sent manually, or Dismiss. "Sent" is only possible after "Approved", and the server checks this too.
4. **Avoid double contact.** A card warns when the same author already has an entry. The Outreach page lists every entry with status, life event and author filters.

## Tech

| Part | Choice | Why |
| --- | --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript | Pages and server code in one project; the brief's stack |
| Styling | Tailwind CSS v4 | Fast to build a consistent UI from design tokens |
| Posts | Bluesky official API (`@atproto/api`) | Public, free, allows search with an app password |
| AI | Google Gemini (`@google/genai`), Flash-Lite by default | Free tier; one file to swap for another provider |
| Validation | zod | Checks API input and the AI's answer; also generates the JSON schema sent to Gemini |
| Database | MongoDB (Atlas M0, official driver) | Saves AI results, outreach entries and rate-limit counters |
| Hosting | Vercel | Deploys from GitHub on every push |

## Project structure

```
app/
  page.tsx              Search page (client component)
  outreach/page.tsx     Outreach log (server component, reads MongoDB directly)
  api/search/           Find posts for keywords
  api/analyze/          Ask the AI about posts (reuses saved results)
  api/outreach/         Save a message and its status
components/             SearchBar, PostCard, MessageComposer, ResultsToolbar, ...
lib/
  sources/              Where posts come from: bluesky.ts and sample.ts share one SourceAdapter shape
  ai/                   prompt.ts, schema.ts, analyze.ts (the only Gemini-specific file)
  db/                   MongoDB connection, analyses, outreach, rate limit
  lifeEvents.ts         The life events. Add one here and the prompt, tags and filters follow.
  status.ts             Statuses and which changes are allowed
data/sample-posts.json  21 sample posts, including tricky ones (loss, ad, celebrity, joke, Albanian)
```

All Bluesky, Gemini and database calls run on the server. Keys never reach the browser.

## Run it locally

Requires Node.js 20+.

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Open http://localhost:3000. Sample data works with no keys at all.

### Environment variables

| Name | Required | What it is |
| --- | --- | --- |
| `BLUESKY_HANDLE` | For Bluesky search | Your handle, e.g. `name.bsky.social` |
| `BLUESKY_APP_PASSWORD` | For Bluesky search | Bluesky → Settings → Privacy and security → App passwords. Not your main password. |
| `LLM_API_KEY` | For AI suggestions | Gemini key from https://aistudio.google.com |
| `LLM_MODEL` | No | Defaults to `gemini-3.5-flash-lite` |
| `LLM_FALLBACK_MODEL` | No | Tried once when the main model is overloaded. Defaults to `gemini-3.6-flash` |
| `MONGODB_URI` | For saving | Atlas connection string, or `mongodb://localhost:27017` for a local database |

Local MongoDB with Docker:

```bash
docker run -d --name sla-mongo -p 27017:27017 mongo:8
```

### Without some keys

- No `MONGODB_URI`: search and AI work; saving shows a "not set up" note.
- No `LLM_API_KEY`, or the AI is busy or out of quota: agents write messages themselves.
- No Bluesky keys, or Bluesky is down: use sample data.

## Deploy

1. Create a free MongoDB Atlas M0 cluster, a database user, and allow network access from `0.0.0.0/0` (Vercel has no fixed IPs).
2. Import the repo in Vercel and add the environment variables above, with the Atlas string as `MONGODB_URI`.
3. Deploy. Collections and indexes are created automatically on first use.

## Limits and safeguards

- 10 posts per Analyze all click, and 20 AI calls per hour per visitor, so the public demo can't use up the free Gemini quota.
- AI results are saved per post; searching again costs no AI calls. Regenerate asks again.
- The Gemini client retries once on server errors, never on quota errors, with a 20-second timeout, then tries the fallback model.
- Bluesky search matches words, not exact phrases, so the AI relevance check does most of the filtering.

## More

- [NOTES.md](NOTES.md): decisions, problems hit and fixes, where AI helped and where it got things wrong
- [PLAN.md](PLAN.md): the build plan and progress
