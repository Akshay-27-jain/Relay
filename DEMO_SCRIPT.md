# Relay — 90-Second Demo Walkthrough

Keep it natural and unscripted. Run `npm run dev`, open `http://localhost:3000`, and walk through these beats:

### 1. Opening (0:00 - 0:15)
- Show the landing page.
- Quick summary: "Relay lets a coach sharpen how a learner thinks without talking to them directly. Everything goes through an Intent Card that the coach approves first."
- Mention the two seeded users: Asha (Coach) and Ravi (Learner).

### 2. Coach view (0:15 - 0:40)
- Click **Asha (Demo)**.
- Walk through the dashboard: completed attempts, average revision lift, first-draft trend, and the **coach override rate** (how often the coach disagrees with the AI).
- Click **New Coaching Brief**, create a quick brief, and show the **DRAFT** Intent Card screen. Point out that Ravi can't see it yet until it's approved.
- Go back to **Dashboard**, open Ravi's seeded baseline attempt (`Switching to Usage-Based Pricing Next Quarter`), show the draft, probes, and revision, override one score with a short reason, and add a quick note.

### 3. Learner view (0:40 - 1:15)
- Hit **Switch role (Ravi)** in the top bar.
- Start a **Parallel Challenge (Next Round)**.
- Run through the 4 steps quickly:
  1. Write a short rough draft.
  2. Show the 2-3 Socratic probes (labeled AI-generated, no answer handed over) and fill in quick answers.
  3. Submit a tighter revised answer.
  4. Show the feedback, revision lift score, and coach note if present.

### 4. Progress & wrap-up (1:15 - 1:30)
- Open **View Progress Charts** to show baseline vs. latest scores, first-draft trend, and revision lift across the two rounds.
- Flip back to **Asha** for a second to show the coach dashboard updating live with Round 2 and the new override rate.
- Close with one sentence on what you'd build next (turning overrides into prompt regression tests and adding real auth).
