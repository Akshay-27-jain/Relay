# Relay

**AI-mediated thinking-coaching platform** where **User A (Coach)** sharpens how **User B (Learner)** thinks — with **zero direct messaging** between them. An AI layer sits strictly in the middle, governed by a coach-approved **Intent Card**.

> **Disclaimer:** Relay simulates workplace/business reasoning practice only. It does not provide medical, therapeutic, legal, or personal-life advice.

---

## Architecture

```mermaid
flowchart LR
  subgraph Coach["User A · Coach (Asha)"]
    B["Coaching Brief<br/>(skill, intent, style, don't-do)"]
    IC["Intent Card Review & Edit<br/>(4-criterion rubric 1–4)"]
    OV["Attempt Review<br/>(Score Overrides + One-way Note)"]
  end

  subgraph Gate["Approval Gate"]
    AP{"Status:<br/>APPROVED?"}
  end

  subgraph AI["Server-side AI Layer (Gemini)"]
    G1["Intent Card Generator<br/>(Zod validated + retry)"]
    G2["Challenge Generator<br/>(Baseline / Parallel / Follow-up)"]
    G3["Socratic Probe Generator<br/>(2–3 Qs, no answers)"]
    G4["Rubric Evaluator<br/>(reasoning moves only)"]
  end

  subgraph Learner["User B · Learner (Ravi)"]
    L1["1. Draft"]
    L2["2. Probes"]
    L3["3. Revise"]
    L4["4. Feedback & Progress"]
  end

  B --> G1 --> IC --> AP
  AP -- "DRAFT (blocked)" --> IC
  AP -- "APPROVED (fixed context)" --> G2 --> L1
  AP -.-> G3
  AP -.-> G4
  L1 --> G3 --> L2 --> L3 --> G4 --> L4
  L4 --> OV
  OV -- "Notes + Overrides<br/>feed next round" --> G2
  OV -- "Override Rate<br/>(calibration)" --> Coach
```

---

## Key Features
- **Coach approval gate:** Server-side checks ensure `DRAFT` Intent Cards and unapproved challenges can never be accessed by learners.
- **Intent Card as fixed system context:** Every post-approval AI call embeds the approved Intent Card JSON verbatim.
- **Strict structured JSON + retry:** Gemini outputs are extracted, validated with Zod (exact 4 rubric keys, integer 1–4 bounds), and retried up to 3 times with error feedback on invalid JSON.
- **Measurement built in:**
  - Baseline vs. latest rubric scores per criterion (Recharts)
  - **Revision lift** (`revised − firstDraft`)
  - **First-draft trend** across rounds
  - **Coach override rate** (AI calibration signal on Coach dashboard)
- **Honest AI transparency:** Every AI-generated element is labeled (`AI-generated` or `AI-generated · Demo mode`). Errors show a visible banner and **Retry** button.

---

## Demo Accounts
Seeded automatically by `npm run db:setup`:

| Role | Name | Email | What to try |
| --- | --- | --- | --- |
| Coach (User A) | **Asha** | `asha@relay.demo` | Dashboard, New Brief, Intent Card approval, Attempt overrides & notes |
| Learner (User B) | **Ravi** | `ravi@relay.demo` | 4-step challenge flow, parallel challenge, Progress charts |

Use the **Switch role** button in the top navigation bar at any time to flip between Asha and Ravi in one click, or sign in with your own name/email.

---

## Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# Add GEMINI_API_KEY for live Gemini calls.
# Or set DEMO_AI_MODE="true" for offline demo mode without an API key.

# 3. Also set DATABASE_URL in .env for Prisma CLI (SQLite local default)
# DATABASE_URL="file:./dev.db"

# 4. Generate Prisma client, push schema, and seed demo data
npm run db:setup

# 5. Start the dev server
npm run dev
```

Open `http://localhost:3000`.

### Run Unit Tests
```bash
npm test
```

Tests cover:
- Intent Card schema validation (`tests/schemas.test.ts`)
- Scoring-JSON validation (range checks, missing/duplicate/unknown criterion keys, fenced JSON extraction)
- Improvement metrics (`tests/metrics.test.ts`): revision lift, per-criterion delta, override application, deduplicated coach override rate, baseline-vs-latest & first-draft trend, empty-state safety

---

## Vercel Deployment (PostgreSQL)

Relay uses SQLite locally with validated JSON string columns so the exact same models work cleanly on PostgreSQL without type drift.

### Exact Deploy Steps
1. Provision a PostgreSQL database (Vercel Postgres, Neon, or Supabase) and copy the connection URL (`DATABASE_URL`).
2. Swap the active Prisma schema to PostgreSQL before building in production (or commit the swap on your deploy branch):
   ```bash
   cp prisma/schema.postgresql.prisma prisma/schema.prisma
   ```
3. Push the repo to GitHub and import it into Vercel.
4. Set these **Environment Variables** in Vercel Project Settings → Environment Variables:
   - `DATABASE_URL` — your PostgreSQL connection string (`postgresql://...`)
   - `GEMINI_API_KEY` — Google AI Studio Gemini API key
   - `GEMINI_MODEL` — `gemini-2.5-flash` (optional; default is `gemini-2.5-flash`)
   - `DEMO_AI_MODE` — `false` (keep `false` in production so real Gemini errors surface clearly)
   - `SESSION_SECRET` — random 32+ byte secret (`openssl rand -base64 32`)
5. Deploy. Vercel runs `npm run build` (`prisma generate && next build`).
6. Run schema push and seed once against production PostgreSQL:
   ```bash
   DATABASE_URL="postgresql://..." npx prisma db push
   DATABASE_URL="postgresql://..." npm run db:seed
   ```

---

## Deliverables Included
- [DEMO_SCRIPT.md](./DEMO_SCRIPT.md) — 90-second walkthrough covering both roles
- [ONE_PAGER.md](./ONE_PAGER.md) — Product rationale, decisions, measurement, assumptions, next steps
- [.env.example](./.env.example) — Required & optional env vars
- `prisma/schema.prisma` (SQLite local) & `prisma/schema.postgresql.prisma` (PostgreSQL prod)

---

## Assumptions
1. One active approved Intent Card per coach-learner pairing drives the learner's challenge track; older cards remain accessible in the coach dashboard.
2. Auth is intentionally lightweight (signed HTTP-only cookie + demo switcher) for rapid review; production would swap in Auth.js/Clerk.
3. All JSON fields are stored as validated strings (`String`) for 100% SQLite ↔ PostgreSQL portability.
4. Coach override rate computes distinct overridden `REVISION` criteria divided by total AI-scored `REVISION` criteria across completed attempts (4 per attempt).
5. Because `GEMINI_API_KEY` is optional in offline reviewer environments, `DEMO_AI_MODE=true` provides deterministic structured outputs that still pass the exact same Zod validator and are clearly badged `AI-generated · Demo mode`.

## What I'd Do Next
- Turn coach overrides into a golden prompt-regression test suite.
- Add Auth.js/Clerk + multi-org coach cohorts and explicit learner invitations.
- Add adaptive follow-up challenge routing targeting each learner's weakest criterion.
- Track Gemini latency, retry counts, and token cost per round in an ops panel.
- Add a dual-grader consistency check to catch ambiguous rubric descriptors automatically.
