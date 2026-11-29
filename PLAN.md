# Execution Plan: Social Listening Outreach Agent

Deadline: **Wed Dec 2, 23:59 CET**. Target submit: Wed ~20:00 CET.
UI design: [Outreach Agent UI canvas](https://claude.ai/artifact/DVo9THM6hCVuUJLaNmmpBD) (search & review, outreach page, states).

## 1. Stack

| Part | Choice | Why |
|---|---|---|
| App | Next.js (App Router) + React + TypeScript | Brief |
| Styling | Tailwind CSS | Brief; matches the design tokens below |
| Live data | Bluesky via `@atproto/api` | Official, free, has search |
| Sample data | `data/sample-posts.json` | Reliable demo, shows multi-platform design |
| LLM | **Google Gemini (free tier)** via `@google/genai` | No cost. Free tier is small, so the app is built to survive quota limits |
| Validation | `zod` | Validate the LLM's JSON and API inputs |
| Database | MongoDB Atlas (free) via official `mongodb` driver | Fewer layers than Mongoose; zod already defines shapes |
| Hosting | Vercel | Brief |

Libraries added: `@atproto/api`, `@google/genai`, `mongodb`, `zod`. Nothing else.

## 2. Environment variables

```
BLUESKY_HANDLE=
BLUESKY_APP_PASSWORD=
LLM_API_KEY=          # Gemini key from aistudio.google.com
LLM_MODEL=            # a free-tier Flash model name; check AI Studio for the current one
MONGODB_URI=
```

`.env.local` holds real values (git-ignored). `.env.example` lists the names only.

## 3. Folder structure

```
app/
  page.tsx                  # Search & review page
  outreach/page.tsx         # Outreach table (phase 2)
  api/search/route.ts       # POST: keywords + source -> Post[]
  api/analyze/route.ts      # POST: { posts } -> results (one per post)
  api/outreach/route.ts     # GET list, POST save/update status (phase 2)
components/
  SearchBar.tsx
  ResultsToolbar.tsx        # count, Analyze all + progress, Hide not relevant
  PostCard.tsx              # left: post, right: MessageComposer
  MessageComposer.tsx       # toggle, textarea, AI button, actions
  StatusBadge.tsx
  LifeEventTag.tsx
lib/
  lifeEvents.ts             # single source of truth: keys, labels, colors
  sources/
    types.ts                # Post + SourceAdapter
    sample.ts
    bluesky.ts
    index.ts                # getAdapter(name)
  ai/
    prompt.ts               # the prompt (plain text, easy to change live)
    schema.ts               # zod schema for Analysis
    analyze.ts              # analyzePost(post) -> Analysis (only Gemini code lives here)
  db/
    mongo.ts                # cached MongoClient
    outreach.ts             # small helpers: findByPostIds, upsert, updateStatus
  status.ts                 # allowed status transitions
data/
  sample-posts.json
```

## 4. How a request flows

1. **Search.** `POST /api/search` → adapter returns `Post[]`. Cards render immediately, no AI.
   Server also looks up these postIds in MongoDB and returns any saved analysis/status/message,
   plus whether the author was contacted before.
2. **Manual.** Agent types in the box, copies, approves. No AI needed.
3. **Suggest with AI.** Card calls `POST /api/analyze` with one post.
   - Already analyzed in MongoDB? Return it (no Gemini call).
   - Otherwise call Gemini, validate with zod, save, return.
4. **Analyze all.** Browser loops over the visible, not-yet-analyzed posts, sends one per request,
   **2 at a time** (free tier allows ~5 requests/minute), max **10 posts** per click.
   Each card updates as its result arrives; toolbar shows "Analyzing 4 of 10".
5. **Statuses.** `drafted → approved → sent_manually`; `dismissed` from any state.
   "Mark as sent manually" is disabled until approved. Enforced in `lib/status.ts` on the server too.

## 5. Gemini specifics (free tier)

- Ask for JSON with `responseMimeType: "application/json"` and a response schema, then **still**
  validate with zod (the model can return odd shapes).
- One call per post returns: `relevant`, `lifeEvent`, `reason`, `publicReply`, `privateMessage`.
  The toggle just switches which draft is shown; no second call.
- Errors mapped to friendly per-card messages:
  | Case | Message |
  |---|---|
  | No `LLM_API_KEY` | "AI suggestions are not configured. You can still write manually." |
  | 429 / quota | "Daily AI limit reached. You can still write manually." |
  | Bad JSON | "The AI's answer for this post couldn't be read. Try again." |
- **Quota protection:** cache every analysis in MongoDB; Regenerate is the only way to force a new call;
  Analyze all is capped at 10; keep own testing light on submission day.
- Swap-ability: only `lib/ai/analyze.ts` knows about Gemini. Moving to Claude/OpenAI = one file.

## 6. Design tokens (from the canvas)

| Token | Value |
|---|---|
| Font | Inter |
| Background | `#F6F6F4` |
| Surface / border | `#FFFFFF` / `#E6E6E1` |
| Text / muted | `#1B1B1F` / `#6B6B73` |
| Accent (buttons, links) | `#1F4FC2` |
| New baby | bg `#FBEAF0`, text `#9A2456` |
| New home | bg `#E6EEFB`, text `#163C96` |
| Loss of a parent | bg `#EFEDF6`, text `#4E4775` |
| New business | bg `#FCF0DC`, text `#7A4A00` |
| Approved | bg `#E4F3EA`, text `#17663E` |
| Warning (duplicate, AI unavailable) | bg `#FFF7E8`, text `#6E4A00` |
| Error | bg `#FDF0EE`, text `#9B2C1F` |

## 7. Schedule and commits

Each line is roughly one commit. After each: tell what changed and how to test.

### Sun Nov 29: setup
- [ ] Accounts: Gemini key (AI Studio), Bluesky app password, MongoDB Atlas M0, Vercel (GitHub login)
- [ ] Rename folder to drop the trailing space; `git init`; create GitHub repo
- [ ] `chore: scaffold Next.js + TypeScript + Tailwind` → push → connect Vercel → empty page live
- [ ] `feat: Post type, sample adapter and 20 sample posts`
- [ ] `feat: search page shows sample posts` (SearchBar + plain cards)

### Mon Nov 30: Phase 1 (core flow)
- [ ] `feat: Bluesky adapter and source selector` (login once, reuse session; per-keyword search, merge, dedupe; at-uri → bsky.app URL; friendly auth/429 errors)
- [ ] `feat: post card with message box, public/private toggle and copy` (two text values per card)
- [ ] **Tag `v0.1-manual`**: manual flow works with no AI, deployed
- [ ] `feat: Gemini analysis with prompt and zod validation` (`/api/analyze`, lifeEvents.ts)
- [ ] `feat: Suggest with AI and Regenerate on cards` (confirm before replacing typed text)
- [ ] `feat: Analyze all with concurrency limit and hide-not-relevant filter`
- [ ] Prompt check against hardest samples (loss, celebrity baby, product ad, joke); log results in NOTES.md

### Tue Dec 1: Phase 2 (review workflow)
- [ ] `feat: MongoDB connection and outreach collection` (unique index on postId, index on authorHandle)
- [ ] `feat: save analyses and reuse them before calling Gemini`
- [ ] `feat: statuses approve / sent manually / dismiss` (+ messageSource manual / ai / ai_edited)
- [ ] `feat: duplicate-author warning on cards`
- [ ] `feat: outreach page with status and life event filters`
- [ ] `feat: simple rate limit on /api/analyze` (per IP, in MongoDB)
- [ ] Saved searches only if all of the above is done and deployed

### Wed Dec 2: ship
- [ ] Morning: README (setup, env vars, run, architecture), polish states from the States board
- [ ] Test on the deployed URL (Sample + Bluesky), **light on AI calls**
- [ ] Early afternoon: record video (≤5 min). Show: manual message, Suggest with AI, a loss post, a Not relevant post, statuses, outreach page with duplicate warning
- [ ] Write-up from NOTES.md (1 page)
- [ ] Submit by ~20:00 CET

## 8. Likely live-call changes (design for these)

- Add a life event (e.g. marriage): one entry in `lib/lifeEvents.ts` + one line in the prompt
- Change tone or rules: edit `lib/ai/prompt.ts`
- Add a field to the card: `PostCard.tsx`
- Add a new source: new file in `lib/sources/` + one line in `index.ts`
- Change a status rule: `lib/status.ts`

## 9. Risks

| Risk | Mitigation |
|---|---|
| Gemini free quota runs out | MongoDB cache, Analyze all cap, manual fallback, light testing on demo day |
| Bluesky results thin in the demo | Sample data is the main demo path; pre-test live keywords |
| Drafts sound salesy or tone-deaf | Test hardest samples early; tighten prompt; note failures for write-up |
| Too much code to explain | No extra libraries, no state library, small files, short comments |
