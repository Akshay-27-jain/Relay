# Approach & Working Notes

This doc summarizes how I approached building Relay, the decisions and bugs I hit along the way, and how I used AI during development.

## Problem framing
The assignment asks for a coaching platform where User A (Coach) coaches User B (Learner) to think better, with no direct chat between them.

Before writing code, I broke the problem into three things that actually matter:
1. **Intent preservation**: How do we stop the AI from turning the coach's goal into generic advice? Solution: an editable `DRAFT` Intent Card that must be explicitly approved (`APPROVED`) before anything reaches the learner, then passed verbatim as fixed system context in every AI call.
2. **Real learner experience**: What does practice feel like? A tight 4-step loop (Draft, Probes, Revise, Feedback) using short workplace scenarios, where the AI is forced to ask questions instead of lecturing.
3. **Proof of improvement**: How do we know it worked? Comparing a baseline scenario against parallel-difficulty rounds on the same 4-criterion rubric, separating revision lift (responding to probes) from first-draft trend (actually internalizing the habit), and tracking coach override rate as a calibration signal.

## Build order
1. Sketched the data model and file layout (`User`, `Pairing`, `Brief`, `IntentCard`, `Challenge`, `Attempt`, `CoachNote`, `Override`). Kept JSON columns as validated strings so the schema moves cleanly from local SQLite to PostgreSQL on Vercel.
2. Built the AI layer (`src/lib/ai/`) with structured Gemini JSON calls, Zod validation checking exact rubric keys and 1-4 bounds, and a 3-attempt retry loop that feeds validation errors back into the prompt.
3. Built the Coach and Learner API routes with server-side role checks (so `DRAFT` cards can't be fetched or turned into challenges by a learner).
4. Built the UI pages and Recharts dashboards, seeded one approved card plus one completed baseline attempt so reviewers don't land on empty screens.
5. Tested the full loop in the browser as both Asha and Ravi, fixed what broke, wrote unit tests, and set up the Vercel PostgreSQL schema.

## Issues I caught and fixed
- **Offline font build failure**: `next/font/google` failed when building without internet access. Switched to a clean system sans stack so builds work reliably anywhere.
- **TypeScript narrowing in learner history**: Tightened the null check on `challenge.attempt` in `LearnerHomeClient.tsx` before rendering scores.
- **Local HTTP cookie flag**: In `next start` (`NODE_ENV=production`), forcing `secure: true` would block session cookies on plain `http://localhost:3000`. Updated cookie logic to mark `secure` only on HTTPS/Vercel deployments.
- **Chart label clipping**: After checking the rendered Recharts graphs in the browser, added extra left/bottom margin and slightly steeper label angles on both dashboard bar charts so criterion names don't clip on the left edge.
- **Missing adaptation cue on challenge view**: Added the `Adapted from coach feedback` badge directly inside the challenge page (it was originally only on the learner list view) so it's clear when prior coach notes shaped the scenario.

## How I used AI during the assignment
I used an AI coding assistant (Antigravity) to speed up scaffolding, write boilerplate API routes and Recharts components, draft unit tests, and run an end-to-end browser check. I drove the product design decisions (hard approval gate, reasoning-moves scoring rule, calibration loop, schema portability, fallback labeling) and reviewed the finished flows, tests, and build directly.

Because no `GEMINI_API_KEY` was set in the local environment, I added an opt-in `DEMO_AI_MODE=true` flag so the full flow can still be reviewed offline while keeping every fallback output clearly labeled `AI-generated · Demo mode`. In default/production mode (`DEMO_AI_MODE=false`), missing or failed Gemini calls show an error with a Retry button instead of silently faking responses.

## Verification
- `npm test`: 12/12 unit tests passing (`tests/schemas.test.ts`, `tests/metrics.test.ts`).
- `npm run build`: clean TypeScript check, lint, and Next.js production build across all 26 routes.
- Full browser walkthrough as Asha and Ravi covering brief creation, Draft lock, edit/save, score override, coach note, role switch, Round 2 parallel challenge, feedback, and progress charts with zero console or 4xx/5xx errors.
