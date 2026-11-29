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

## Problems hit and fixes

- `create-next-app` refuses a non-empty folder; moved PLAN.md/NOTES.md out, scaffolded, moved them back.
- `.env*` in the default .gitignore also ignored `.env.example`; added `!.env.example`.
- Copy button failed in an embedded browser (Clipboard API blocked); added a fallback that selects the text box and uses `document.execCommand("copy")`.
- Plain keyword matching can't link "arrived at 3:12am" to "new baby", so each sample post lists its search terms (sample data only).
- Bluesky hashtags: "#newhome" and "newhome" are different searches, so the "#" is kept for Bluesky and stripped only for sample matching.
- Analyze all on the free Gemini tier: capped at 10 posts, 2 at a time, and stops early if the AI reports quota or a missing key.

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
