# Build Notes (for the write-up)

## Decisions and why

- **Bluesky as live source.** Free official API with keyword search. Reddit/X need paid or commercial access; LinkedIn has no public post search. Confirmed OK by the company.
- **Sample data** (labeled "Sample"): reliable demo and testing without the API; shows how Reddit/X would plug in.
- **AI on demand, not automatic.** Search shows posts instantly; AI runs only on "Suggest with AI" or "Analyze all". Keeps a human in control, lowers cost, app works without the LLM.
- **Two drafts per post** (public reply + private message), one AI call. Public = low-pressure first touch; DM = follow-up.
- **Tone rules:** never mention insurance; celebratory for baby/home/business; brief and gentle for loss, no selling.
- **Relevance filter in the same AI call.** Not about the author's own life event → "Not relevant" with a reason, no draft.
- **Gemini free tier instead of a paid LLM.** No cost. Free tier is small (reports of ~20 requests/day on Flash, changing over time), so: analyses cached in MongoDB, Analyze all capped, clear "AI limit reached" message, manual writing always works. Provider code is isolated in `lib/ai/analyze.ts`.
- **AI never overwrites typed text silently.** Confirm before replacing.
- **Status rules enforced in code:** can't mark as sent before approving.
- **Official `mongodb` driver over Mongoose:** zod already validates shapes; fewer layers to explain.
- **Three collections:** `analyses` (AI cache, keyed by post), `outreach` (one entry per post the agent saved/approved/sent/dismissed), `rate_limits` (per-IP counters that MongoDB deletes itself via a TTL index). Keeping the AI cache apart from outreach means the Outreach page only shows posts a person acted on.
- **App runs without a database.** No `MONGODB_URI` → search and AI still work, saving shows a clear message. Database errors never break search or AI.
- **Status rules in one file** (`lib/status.ts`), used by the card buttons and checked again on the server. "Sent manually" keeps the approved text and is final; Edit (approved → drafted) and Restore (dismissed → drafted) exist so mistakes can be undone.
- **"Contacted before" = any other non-dismissed entry for the same author** (platform + handle). Shown on cards and as amber rows on the Outreach page.
- **Outreach page is a server component** reading MongoDB directly; filters live in the URL, so views can be shared and reloaded.
- **Rate limit:** 20 AI calls per IP per hour, only for real Gemini calls (cached analyses are free).

## Problems hit and fixes

- `create-next-app` refuses a non-empty folder; moved PLAN.md/NOTES.md out, scaffolded, moved them back.
- `.env*` in the default .gitignore also ignored `.env.example`; added `!.env.example`.
- Copy button failed in an embedded browser (Clipboard API blocked); added a fallback that selects the text box and uses `document.execCommand("copy")`.
- Plain keyword matching can't link "arrived at 3:12am" to "new baby", so each sample post lists its search terms (sample data only).
- Bluesky hashtags: "#newhome" and "newhome" are different searches, so the "#" is kept for Bluesky and stripped only for sample matching.
- Analyze all on the free Gemini tier: capped at 10 posts, 2 at a time, and stops early if the AI reports quota or a missing key.
- Next.js 16 with Cache Components flagged the Outreach page: the MongoDB driver calls `new Date()` during prerender. Fixed with `await connection()` inside a `<Suspense>` boundary, so the header is static and the table streams in per request.
- Local testing without Atlas: ran MongoDB in Docker (`docker run -d -p 27017:27017 mongo:8`) and pointed `.env.local` at it.
- Sample authors were all different, so the duplicate warning never showed; added a second post by u/maya_builds.
- First real-key test (Dec 1): Bluesky login and search worked first time, but search matches words, not phrases ("just had a baby" returned posts that only contain "baby"). This is why the AI relevance check matters.
- Same test: Gemini returned 503 "high demand" on every call. The key and model name were valid (a bad key gives 400/403). Added a "busy" error with a clear message, and the analyze route now stops calling the AI after the first busy/quota/key error, so the other posts don't each wait for the same failure.
- 30 minutes later gemini-3.8-flash (the newest Flash) was still overloaded. Added a one-time fallback model on 503 (`LLM_FALLBACK_MODEL`). Wrong keys and quota errors still fail straight away.
- Even then, one post took over 4 minutes. Cause: the Gemini SDK by default retries up to 5 times with waits of up to 60s, on 503 and also on 429 (which only burns more free quota). Set it to one quick retry on 5xx, no retry on 429, and a 20s timeout per request.
- Timed a tiny request on each model the key can use, with no retries: gemini-3.5-flash-lite answered in about 1s, 3.6-flash in about 20s, 3.8/3.7/3.5-flash timed out, and 2.5-flash returned 404. Made Flash-Lite the default and 3.6-flash the fallback. 8 posts now take about 11s instead of 15 minutes.
- Prompt check with real Gemini Flash-Lite, 8 of 8 correct:
  - Relevant: a new baby post and an Albanian baby post (replies came back in Albanian), and a father's death (marked as loss, gentle messages, no pitch).
  - Not relevant: the swaddle ad, the celebrity baby, the monstera "baby" joke, a friend's dad dying (advice request), and a housing-market news post.
- Two fixes from that check: the reasons sometimes said "her" when the post doesn't say, so the prompt and schema now ask for "the author". Not-relevant posts sometimes came back as lifeEvent "other", so they are now always saved as "none", which the Outreach "Not relevant" filter relies on.

## Where AI helped / where it got things wrong

- Helped: scaffolding, design canvas, adapter/prompt structure, test plan.
- Next.js 16 and the SDKs are newer than the assistant's training data; it read the bundled docs and package type definitions before writing code instead of guessing APIs.
- First version of the copy button had no fallback and failed in the embedded browser.

## What I'd build next with another month

- More sources (Reddit and X with commercial access, Mastodon hashtags)
- Scheduled searches with daily digests
- Team accounts, lead assignment, roles
- Analytics: reply rates per life event and message type
- Cheaper relevance-only pass before drafting; feedback loop from agent edits (`messageSource`)
- Multi-language support (e.g. Albanian)
