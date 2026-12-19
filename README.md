# Relay

Relay is a small coaching web app where a Coach (User A) helps a Learner (User B) get sharper at reasoning without ever chatting with them directly. An AI layer sits between the two, and the coach controls how it behaves through an approved **Intent Card**.

Note: Relay is strictly for workplace and business reasoning practice. It is not medical, therapy, or personal life advice.

## Why I built it this way

The main risk in AI-mediated coaching is drift: the coach has a clear goal in mind, but once an LLM takes over, it either gives the answer away or grades answers based on writing polish instead of actual thinking.

To prevent that, I treated the Intent Card as a hard gate rather than a nice-to-have prompt:
1. The coach writes a short brief (skill, intent, what good looks like, coaching style, and a don't-do list).
2. Gemini turns that brief into a structured `DRAFT` Intent Card with a 4-criterion rubric.
3. The learner cannot see anything or start a challenge until the coach edits and approves that card (enforced in the API routes, not just hidden in the UI).
4. Once approved, that exact Intent Card JSON gets injected into every follow-up prompt (challenge generation, Socratic probes, scoring, and feedback).
5. When a coach overrides an AI score or leaves a note, both are saved and passed into the next challenge prompt so the AI adjusts over time.

## How it works

```mermaid
flowchart LR
  subgraph Coach["Coach (Asha)"]
    B["Brief"]
    IC["Edit & approve Intent Card"]
    OV["Score overrides & notes"]
  end

  subgraph AI["Server-side AI (Gemini)"]
    G1["Intent Card generator"]
    G2["Scenario generator"]
    G3["Socratic probes (2-3 Qs)"]
    G4["Rubric scorer"]
  end

  subgraph Learner["Learner (Ravi)"]
    L1["Draft"]
    L2["Probes"]
    L3["Revise"]
    L4["Feedback & progress"]
  end

  B --> G1 --> IC
  IC -- "Only when APPROVED" --> G2 --> L1
  IC -.-> G3
  IC -.-> G4
  L1 --> G3 --> L2 --> L3 --> G4 --> L4
  L4 --> OV
  OV -- "Feeds next round" --> G2
```

## What's inside

- **Coach side (`/coach`)**: Dashboard with KPIs, two Recharts graphs, override rate, brief builder (`/coach/brief`), editable Intent Card approval screen (`/coach/intent/[id]`), and side-by-side attempt review (`/coach/attempts/[id]`) with score overrides and one-way notes.
- **Learner side (`/learner`)**: Active approved skill, challenge list, 4-step flow (`/learner/challenge/[id]`: Draft, Probes, Revise, Feedback), and progress page (`/learner/progress`) with baseline vs. latest rubric scores, first-draft trend, and revision lift.
- **Structured AI pipeline (`src/lib/ai/`)**: Uses Gemini JSON mode, validates every output with Zod against the exact 4 rubric keys and 1-4 integer bounds, and retries up to 3 times if the JSON comes back invalid. Errors show a clear banner with a Retry button.
- **Honest AI labeling**: Every AI-generated scenario, probe, score, and feedback block has an `AI-generated` badge. If no `GEMINI_API_KEY` is set and `DEMO_AI_MODE=true` is turned on for local review, outputs use deterministic fallback fixtures clearly stamped `AI-generated · Demo mode`.

## Demo accounts

Seeded automatically by `npm run db:setup`:

| Role | Name | Email |
| --- | --- | --- |
| Coach | Asha | `asha@relay.demo` |
| Learner | Ravi | `ravi@relay.demo` |

There is a **Switch role** button in the top bar so you can jump between Asha and Ravi in one click, or you can sign in with any name and email.

## Run locally

```bash
npm install
cp .env.example .env.local
# Add GEMINI_API_KEY for live Gemini calls.
# For offline review without a key, set DEMO_AI_MODE="true" in .env.local.

npm run db:setup
npm run dev
```

Open `http://localhost:3000`.

Tests:
```bash
npm test
```

The test suite covers Intent Card and scoring JSON validation (`tests/schemas.test.ts`) plus revision lift, override application, override rate, and trend calculations (`tests/metrics.test.ts`).

## Deploying to Vercel

1. Create a PostgreSQL database (Vercel Postgres, Neon, or Supabase) and grab the connection string.
2. Switch Prisma to the PostgreSQL schema:
   ```bash
   cp prisma/schema.postgresql.prisma prisma/schema.prisma
   ```
3. Push the repo to GitHub and import it in Vercel.
4. Add these env vars in Vercel:
   - `DATABASE_URL` (`postgresql://...`)
   - `GEMINI_API_KEY` (your Google AI Studio key, server-side only)
   - `GEMINI_MODEL` (`gemini-2.5-flash`)
   - `DEMO_AI_MODE` (`false`)
   - `SESSION_SECRET` (random string, e.g. `openssl rand -base64 32`)
5. Deploy, then run schema push and seed once against Postgres:
   ```bash
   DATABASE_URL="postgresql://..." npx prisma db push
   DATABASE_URL="postgresql://..." npm run db:seed
   ```

## Docs

- [ONE_PAGER.md](./ONE_PAGER.md) — product overview, tradeoffs, and measurement model
- [APPROACH.md](./APPROACH.md) — how I built this, what I changed along the way, and how I used AI tools
- [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) — 90-second walkthrough outline for recording the video

## Assumptions

- One active approved Intent Card per coach-learner pair drives the current track; older cards stay viewable in the coach dashboard.
- Auth is intentionally simple (signed HTTP-only cookie and demo switcher) so reviewers can test both sides quickly. A real rollout would use Auth.js or Clerk.
- JSON fields are stored as validated strings in Prisma so the exact same models work on SQLite locally and PostgreSQL in production.
- Coach override rate counts distinct overridden `REVISION` criteria divided by total AI-scored `REVISION` criteria across completed attempts (4 per attempt).

## What I'd do next

- Save coach overrides as a regression eval set to test rubric scoring stability whenever prompts or models change.
- Add real auth, team workspaces, and coach invitations for multiple pairs.
- Automatically generate follow-up scenarios aimed at whichever rubric criterion is lagging.
- Log Gemini latency, token cost, and JSON retry counts per round.
