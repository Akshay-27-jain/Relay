# Relay — Product One-Pager

## What I Built
**Relay** is an AI-mediated multi-user coaching platform where **User A (Coach)** sharpens how **User B (Learner)** thinks without any direct chat channel between them.

- **Coach flow (User A):** Creates a Coaching Brief (target thinking skill, intent statement, "what good looks like", style, and don't-do list). AI generates a structured **Intent Card** (`DRAFT`) containing a plain-language restatement and a 4-criterion reasoning rubric (1–4 scale). The coach edits and explicitly **APPROVES** it — nothing reaches the learner before approval.
- **Learner flow (User B):** Works through AI-generated workplace scenarios using a 4-step loop (**Draft → Probes → Revise → Feedback**). Every AI output is clearly labeled as AI-generated, and the AI asks 2–3 Socratic questions in the coach's style without giving the answer or lecturing.
- **Calibration & Measurement loop:** Coaches review completed attempts side-by-side, override any AI rubric score with a reason, and leave a one-way note. Notes appear on feedback and are injected (alongside overrides) into the prompt for the learner's next parallel challenge.

## Key Product Decisions & Why
1. **The Intent Card is the approval gate, not just a prompt.** Separating `DRAFT` from `APPROVED` (enforced server-side on API routes, not just hidden in UI) guarantees coach intent is inspected and locked before anything reaches the learner.
2. **Fixed system context on every AI call.** The approved Intent Card JSON is injected verbatim into every prompt (challenge generation, Socratic probes, scoring, feedback), preventing drift across rounds.
3. **Score reasoning moves, never writing polish.** Both the rubric descriptors and scoring prompt explicitly penalize grading length, buzzwords, or essay confidence.
4. **Structured JSON + strict Zod validation + retry.** Gemini responses are parsed, checked against the exact 4 rubric criterion keys and integer 1–4 bounds, and retried up to 3 times with validation error feedback on malformed output.
5. **Honest AI labeling & graceful failure.** Missing/failing Gemini calls surface a visible error with a Retry button. For environments without a key, an explicit `DEMO_AI_MODE=true` fallback is available and visibly stamped `AI-generated · Demo mode` so reviewers are never misled.
6. **Workplace/business scope only.** Hard system guardrails and a persistent UI disclaimer ensure Relay is thinking practice, not medical, therapeutic, or personal advice.

## How Improvement Is Measured
- **Baseline vs. Parallel comparison:** Round 1 establishes a diagnostic Baseline; later rounds generate parallel-difficulty scenarios in different workplace domains scored on the exact same 4-criterion rubric.
- **Revision Lift:** `revisedScore − firstDraftScore` (per criterion and attempt average). Measures how well the learner responds to Socratic probing.
- **First-Draft Trend:** Change in unassisted `firstDraftAvg` across rounds. The true test of durable skill growth — is the learner catching assumptions *before* being probed?
- **Coach Override Rate:** `distinctOverriddenRevisedCriteria / totalScoredRevisedCriteria`. Shown on the coach dashboard as an AI calibration signal; a persistently high rate signals the Intent Card descriptors or scoring prompt need refinement.

## Assumptions
- Single active approved Intent Card per coach-learner pairing drives the learner's current challenge track (older cards remain inspectable by the coach).
- Demo auth uses signed HTTP-only cookies without passwords so reviewers can switch between **Asha (Coach)** and **Ravi (Learner)** in one click. Production would swap in OAuth/SSO.
- Local development uses SQLite with validated JSON strings for zero-setup portability; `prisma/schema.postgresql.prisma` mirrors the schema verbatim for PostgreSQL on Vercel/Neon/Supabase.
- Override rate defaults to `revision_only` slots (4 scored criteria per completed attempt) so the denominator matches what coaches actually calibrate most frequently.

## What I'd Do Next
1. **Prompt regression suite:** Store anonymized coach overrides as golden eval cases to test rubric scoring stability whenever models or prompts change.
2. **Real Auth & Multi-cohort Orgs:** Replace demo switcher with Auth.js/Clerk, org workspaces, and coach-assigned pairings across teams.
3. **Adaptive Difficulty & Skill Graph:** Unlock follow-up scenarios automatically targeting the learner's lowest-scoring criterion across rounds.
4. **Live Gemini Streaming & Latency Telemetry:** Stream probe generation, record per-call token cost/latency, and alert on rising JSON retry rates.
5. **Blind Dual-Scoring Check:** Periodically run a second independent grader pass to flag ambiguous rubric criteria before a coach even reviews them.
