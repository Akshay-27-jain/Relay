# Relay — One-Pager

## What I built
Relay is a coaching platform where a Coach (User A) helps a Learner (User B) think more clearly, without a direct chat between them. An AI layer mediates everything, constrained by an Intent Card that the coach approves first.

- **Coach (`/coach`)**: Builds a brief (skill, intent, what good looks like, coaching style, don't-do rules), reviews and edits the AI-generated Intent Card, and approves it before anything reaches the learner. After attempts come in, the coach sees the first draft, probes, revision, and AI scores side by side, can override any score with a reason, and can leave a short note.
- **Learner (`/learner`)**: Gets a workplace scenario matched to the approved skill and works through four steps: Draft, Probes (2-3 Socratic questions in the coach's style, no answers given), Revise, and Feedback. A progress page compares baseline vs. latest scores and shows first-draft trends.

## Key decisions and why
- **Hard approval gate on Intent Cards**: Enforcing `DRAFT` vs. `APPROVED` on the API routes (not just the UI) makes sure a learner never receives unreviewed AI coaching.
- **Intent Card as fixed system context**: Injecting the exact approved Intent Card JSON into every challenge, probe, scoring, and feedback call keeps the coach's voice and rubric consistent across rounds.
- **Reasoning moves over writing polish**: Rubrics and scoring prompts explicitly ignore essay length, formatting, and tone. A short sharp answer that names a hidden assumption and a test should beat a long generic paragraph.
- **Strict JSON validation + retry**: Every Gemini response goes through Zod validation against the exact 4 rubric keys and integer 1-4 bounds, with up to 3 attempts passing the validation error back to the model.
- **Graceful failure and honest labeling**: All AI outputs carry an `AI-generated` badge. Missing or failing API calls show a clear error with a Retry button. For offline local review with no API key, `DEMO_AI_MODE=true` provides deterministic fallback fixtures clearly stamped `AI-generated · Demo mode`.
- **Workplace reasoning only**: Prompts and a footer disclaimer keep Relay focused on business/workplace decisions, not medical, therapy, or personal advice.

## How improvement is measured
- **Baseline vs. parallel rounds**: Round 1 sets a baseline. Later rounds use new workplace scenarios at similar difficulty, scored against the same 4-criterion rubric.
- **Revision lift**: `revisedScore - firstDraftScore` (per criterion and attempt average), showing how much the learner improves once nudged by probes.
- **First-draft trend**: Change in unassisted first-draft scores across rounds. This matters most because it shows whether the learner is starting to ask those questions on their own before any probes arrive.
- **Coach override rate**: Distinct overridden `REVISION` criteria divided by total scored `REVISION` criteria. A high override rate tells the coach the rubric wording or scoring prompt is out of sync with their judgment.

## Assumptions
- One active approved Intent Card per coach-learner pair drives the learner's current challenge sequence.
- Auth uses signed HTTP-only cookies plus a demo switcher (`Asha` and `Ravi`) so reviewers can test both sides quickly.
- Prisma stores JSON payloads as validated strings so the schema stays identical between local SQLite and production PostgreSQL.

## What I'd do next
1. Turn coach overrides into a golden eval suite to catch scoring regressions when prompts or models change.
2. Swap demo auth for Auth.js or Clerk with multi-cohort team support.
3. Add adaptive follow-up rounds that automatically target the learner's weakest rubric criterion.
4. Track Gemini latency, retry rates, and token cost per challenge.
5. Periodically run a second blind grading pass to flag vague rubric descriptors early.
