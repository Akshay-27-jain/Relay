# Relay — 90-Second Demo Script

A crisp walkthrough showing both sides of **Relay** in under 90 seconds.

> **Pre-req:** Database seeded (`npm run db:setup`) and app running (`npm run dev`). Demo accounts **Asha (Coach)** and **Ravi (Learner)** are pre-seeded with one approved Intent Card and one completed Baseline attempt.

---

### 0:00–0:15 — Landing & Core Idea
- Open `http://localhost:3000`.
- Point out the architecture bar: **Coach Brief → Intent Card → Coach Gate → AI Layer → Calibration**.
- Emphasize: **no direct chat channel exists between Coach and Learner.**

### 0:15–0:40 — Coach Side (User A: Asha)
- Click **Asha (Demo)**.
- Show the **Coach Dashboard** KPIs: Completed Attempts, Avg Revision Lift, First-Draft Trend, and **Coach Override Rate** (AI calibration signal).
- Click **New Coaching Brief** → pick *Weighing Evidence* (or keep *Spotting Assumptions*), review the style and don't-do list, click **Generate Intent Card (Draft)**.
- Point out the **DRAFT** lock badge: *nothing reaches Ravi until approved.*
- Edit a rubric descriptor inline, then click **Approve & Release to Learner**.
- Return to **Dashboard**, open Ravi's seeded **Baseline Attempt**, inspect First Draft → Probes → Revision, adjust one criterion score with a short reason (**Override**), and add a one-way **Coach Note**.

### 0:40–1:15 — Learner Side (User B: Ravi)
- Click **Switch role (Ravi)** in the top navbar.
- Point out the approved skill summary and the **Start Parallel Challenge (Next Round)** button.
- Click it — note the badge **Adapted from coach note** (proving coach notes & overrides fed into the next scenario without opening a chat!).
- Walk through the 4-step indicator:
  1. **Draft** — submit an initial recommendation.
  2. **Probes** — answer the 2–3 AI-generated Socratic questions (labeled *AI-generated*, no answers handed out).
  3. **Revise** — submit an improved answer incorporating the probes.
  4. **Feedback** — inspect Rubric Feedback, Revision Lift, and the Coach Note if present.

### 1:15–1:30 — Progress & Measurement
- Click **View Progress Charts**.
- Show **Baseline vs. Latest Rubric Scores**, **First-Draft Trend** (unassisted reasoning over rounds), and **Revision Lift per Round**.
- Switch back to **Asha** briefly to show the updated Coach Override Rate and multi-round trend line.
