# Social Listening Outreach Agent: Write-up

**Live app:** https://social-listening-agent-smoky.vercel.app · Next.js 16, React 19, TypeScript, Tailwind, Gemini, Bluesky API, MongoDB Atlas, Vercel

An agent enters keywords or hashtags. The app finds public posts about a new baby, a new home, the loss of a parent or a new business, and the AI suggests a public reply and a private message for each person. A person reviews, edits and sends every message by hand. The app can't post or send anything.

## Decisions I made and why

- **Bluesky as the live source.** It has a free, official search API. Reddit and X need paid access, and LinkedIn has no public post search. Labeled sample posts keep the demo reliable. Every source follows one small `SourceAdapter` shape, so adding one is a single file.
- **No sending, by design.** The only Bluesky calls are sign-in and search. Agents copy the message, send it themselves and mark it "Sent manually". That's only allowed after "Approved", and the server checks the rule too, not just the buttons.
- **Messages never pitch insurance.** The brief asks for a *genuine conversation*. A pitch under a birth or funeral post reads as spam, so drafts are warm and personal, and gentle for a loss. The agent introduces the company once the person replies.
- **The AI filters as well as writes.** Bluesky matches words, not meaning, so one AI call decides whether the post is about the *author's own* life event, explains why, and writes the drafts. Ads, news, jokes and posts about other people are marked "Not relevant".
- **AI on demand, built for the free tier.** Posts appear instantly, and the AI runs only when asked. Results are saved per post, Analyze all does 10 per click, each visitor gets 20 AI calls per hour, and the default model (Flash-Lite) has a fallback. All Gemini code is in one file.
- **No double contact.** Cards warn when an author already has an entry, and the Outreach page highlights them.
- **Fails gracefully.** No database: search and AI still work. AI down: agents write by hand. Bluesky down: sample data.
- **Simple, explainable code.** Functional components, the official MongoDB driver (no ORM), zod for API input and the AI's answer, and one file each for life events and status rules.

## What I'd build next with another month

- Reddit and X with commercial API access, and Mastodon hashtags.
- Exact-phrase search and an equal share of results per keyword, to cut noise before the AI runs.
- Saved searches that run daily and send the team a digest.
- Team sign-in, lead assignment, roles, and a record of who approved what.
- Learning from agents: the app already records whether a message was AI, edited or manual. Combined with reply rates, that can improve the prompt.

## Where AI helped me, and where it got things wrong

**Helped:** I had no experience with Next.js before this project. AI helped me work through it and get the most out of the framework. It also helped with planning, the UI design, scaffolding, the adapter and prompt structure, the status rules, and testing.

**Got wrong, and how I caught it:**
- **It chose the newest Gemini model**, which was overloaded for over half an hour in real testing. I timed every available model, and Flash-Lite answered in about one second.
- **It missed that the Gemini SDK retries quietly:** up to 5 times, waiting up to a minute, even on quota errors. One post took 4 minutes. After limiting it to one quick retry and a 20-second timeout, 8 posts took 11 seconds instead of 15 minutes.
- **Drafts guessed gender** ("her daughter") when the post didn't say. The prompt now says "the author".
- **UX gaps:** Analyze all stopped at 10 posts without saying so, and the Outreach page crashed when the database was unreachable on the first deploy. The button now shows the count, and the page shows a clear note.