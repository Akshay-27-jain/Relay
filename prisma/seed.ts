import { PrismaClient } from "@prisma/client";
import type { AttemptEvaluation, IntentCardContent } from "../src/lib/schemas";
import { applyOverridesToEvaluation } from "../src/lib/metrics";

const prisma = new PrismaClient();

const SEED_INTENT_CARD: IntentCardContent = {
  skill: "spotting_assumptions",
  skillLabel: "Spotting Assumptions",
  plainLanguageIntent:
    "Help Ravi slow down before jumping to product or operations recommendations so he can surface hidden premises, weigh which assumption carries the most downside risk, and propose a fast low-cost check before committing team resources.",
  probingStyle:
    "Challenging yet respectful: ask sharp, concise questions that target one specific weak link in Ravi's reasoning at a time. Never lecture or supply the answer.",
  dontDoList: [
    "Never give the final recommendation or answer directly",
    "Do not reward essay length or polished corporate buzzwords",
    "Avoid generic textbook lectures about critical thinking",
    "Never give personal, medical, or therapeutic advice",
  ],
  rubric: [
    {
      key: "assumption_identification",
      name: "Assumption Identification",
      description: "Explicitly surfaces unstated premises driving the recommendation.",
      levels: {
        "1": "Treats conclusions as facts; names zero unstated assumptions.",
        "2": "Mentions one surface-level assumption without connecting it to the decision.",
        "3": "Identifies 2+ concrete assumptions that the recommendation depends on.",
        "4": "Separates critical load-bearing assumptions from minor ones and ties each to outcomes.",
      },
    },
    {
      key: "hidden_constraints",
      name: "Hidden Constraint Awareness",
      description: "Flags unmentioned limits around capacity, timeline, incentives, or dependencies.",
      levels: {
        "1": "Ignores operational, customer, or team constraints outside the prompt text.",
        "2": "Alludes vaguely to 'resources' or 'risk' without specifying what constrains the plan.",
        "3": "Names specific missing constraints that could block execution.",
        "4": "Explains how interacting constraints reshape the viable option set.",
      },
    },
    {
      key: "risk_prioritization",
      name: "Risk Prioritization",
      description: "Ranks which assumption would cause the largest downside if wrong.",
      levels: {
        "1": "Lists concerns flatly with no sense of impact or likelihood.",
        "2": "Highlights a risk intuitively without comparing stakes or reversibility.",
        "3": "Prioritizes the riskiest assumption using a clear impact or reversibility lens.",
        "4": "Distinguishes reversible bets from one-way doors and prioritizes the decisive unknown.",
      },
    },
    {
      key: "verification_plan",
      name: "Verification Plan",
      description: "Proposes fast, low-cost checks to test key assumptions before full commitment.",
      levels: {
        "1": "Commits immediately or says 'do more research' with no testable step.",
        "2": "Suggests gathering feedback broadly without defining a falsifiable signal.",
        "3": "Proposes a concrete, bounded test to validate the riskiest assumption.",
        "4": "Defines a fast test with clear pass/fail thresholds that change the decision.",
      },
    },
  ],
};

const SEED_AI_EVALUATION: AttemptEvaluation = {
  firstDraftScores: [
    {
      criterionKey: "assumption_identification",
      score: 2,
      reasoningMoveEvidence:
        "Mentioned that customers might react poorly, but treated the 40% survey interest as reliable demand.",
    },
    {
      criterionKey: "hidden_constraints",
      score: 1,
      reasoningMoveEvidence:
        "Did not account for support load, billing migration work, or grandfathered contract limits.",
    },
    {
      criterionKey: "risk_prioritization",
      score: 1,
      reasoningMoveEvidence:
        "Treated revenue upside and churn risk equally without flagging which unknown breaks the business case.",
    },
    {
      criterionKey: "verification_plan",
      score: 2,
      reasoningMoveEvidence:
        "Suggested asking sales for opinions, without a measurable trial or decision threshold.",
    },
  ],
  revisedScores: [
    {
      criterionKey: "assumption_identification",
      score: 3,
      reasoningMoveEvidence:
        "Explicitly separated stated survey interest from actual willingness to pay and flagged seat-sharing as an unstated premise.",
    },
    {
      criterionKey: "hidden_constraints",
      score: 2,
      reasoningMoveEvidence:
        "Added customer support capacity for tier migrations, though contract lock-in remained implicit.",
    },
    {
      criterionKey: "risk_prioritization",
      score: 3,
      reasoningMoveEvidence:
        "Ranked annual-plan churn among mid-tier teams as the single highest-impact risk before expanding.",
    },
    {
      criterionKey: "verification_plan",
      score: 3,
      reasoningMoveEvidence:
        "Replaced full rollout with a 30-day cohort test on 15% of new signups tracking conversion and support tickets.",
    },
  ],
  summaryFeedback:
    "Strong jump once pushed on your assumptions: you moved from accepting the survey headline at face value to isolating willingness-to-pay and designing a bounded cohort test. Next round, bring that same skepticism into your first draft — and name concrete pass/fail thresholds that tell you when to roll back.",
  strengths: [
    "Explicitly distinguished stated survey intent from real purchasing behavior in the revision.",
    "Converted a full-launch recommendation into a reversible 30-day cohort experiment.",
  ],
  nextFocus:
    "Before proposing a rollout, state the exact metric threshold that would force you to pause or reverse the test.",
  styleCheckNote: "Direct, challenging tone; no answers lectured or handed over.",
};

async function main() {
  console.log("Seeding Relay database...");

  const asha = await prisma.user.upsert({
    where: { email: "asha@relay.demo" },
    update: { name: "Asha", role: "COACH" },
    create: {
      email: "asha@relay.demo",
      name: "Asha",
      role: "COACH",
    },
  });

  const ravi = await prisma.user.upsert({
    where: { email: "ravi@relay.demo" },
    update: { name: "Ravi", role: "LEARNER" },
    create: {
      email: "ravi@relay.demo",
      name: "Ravi",
      role: "LEARNER",
    },
  });

  const pairing = await prisma.pairing.upsert({
    where: { coachId_learnerId: { coachId: asha.id, learnerId: ravi.id } },
    update: {},
    create: {
      coachId: asha.id,
      learnerId: ravi.id,
    },
  });

  const existingBrief = await prisma.brief.findFirst({
    where: { pairingId: pairing.id, skill: "spotting_assumptions" },
    include: { intentCards: true },
  });

  let intentCard = existingBrief?.intentCards[0] ?? null;

  if (!existingBrief) {
    const brief = await prisma.brief.create({
      data: {
        pairingId: pairing.id,
        skill: "spotting_assumptions",
        intentStatement:
          "I want Ravi to slow down and surface hidden assumptions before recommending a rollout or budget shift.",
        goodLooksLike:
          "He clearly separates what the data proves from what he is assuming, identifies the highest-risk unknown, and proposes a fast way to verify it.",
        coachingStyle: "challenging",
        dontDoListJson: JSON.stringify([
          "Never give the final recommendation or answer directly",
          "Do not reward essay length or polished corporate buzzwords",
          "Avoid generic textbook lectures about critical thinking",
        ]),
      },
    });

    intentCard = await prisma.intentCard.create({
      data: {
        briefId: brief.id,
        status: "APPROVED",
        cardJson: JSON.stringify(SEED_INTENT_CARD),
        approvedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 6),
      },
    });
  }

  if (!intentCard) {
    throw new Error("Failed to resolve seeded IntentCard");
  }

  const existingChallenge = await prisma.challenge.findFirst({
    where: { intentCardId: intentCard.id, type: "BASELINE" },
    include: { attempts: true },
  });

  if (!existingChallenge) {
    const challenge = await prisma.challenge.create({
      data: {
        intentCardId: intentCard.id,
        type: "BASELINE",
        roundNumber: 1,
        title: "Switching to Usage-Based Pricing Next Quarter",
        scenario:
          "Your SaaS company currently charges a flat $99/month per team. Finance noticed that the top 10% of teams generate 45% of infrastructure costs and suggests shifting all accounts to usage-based pricing next quarter. A quick 20-customer email poll showed 40% 'would consider' paying more for heavier usage. Sales leaders worry prospects will stall over unpredictable bills, while the CEO asks for a recommendation by Friday.",
        promptQuestion:
          "Should the company switch to usage-based pricing next quarter? State your recommendation and reasoning.",
        contextUsedJson: JSON.stringify({ note: "Initial baseline challenge (no prior coach notes)." }),
        aiSource: "seed",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5),
      },
    });

    const overrideRecord = {
      criterionKey: "hidden_constraints",
      stage: "REVISION",
      previousScore: 2,
      newScore: 3,
      reason:
        "Ravi actually flagged support capacity plus annual contract migration friction in his second probe answer — worth credit at level 3.",
    };

    const finalScores = applyOverridesToEvaluation(SEED_AI_EVALUATION, [overrideRecord]);

    const attempt = await prisma.attempt.create({
      data: {
        challengeId: challenge.id,
        learnerId: ravi.id,
        status: "COMPLETED",
        firstDraft:
          "Yes, we should move to usage-based pricing next quarter. Infrastructure costs are clearly skewed toward the top 10% of users, and a customer poll already showed 40% are open to paying more. Moving everyone over simplifies our pricing narrative and protects margins immediately. I would ask Sales to share updated pricing decks with existing accounts next month.",
        probesJson: JSON.stringify([
          "Your draft treats '40% would consider paying more' as strong proof of revenue lift. What gap exists between answering an email poll and renewing a contract?",
          "If the top 10% power users absorb a sharp price hike next quarter, what constraint or reaction from Finance, Support, or Legal have you not accounted for yet?",
          "Instead of moving all accounts at once, what is the smallest test that would disprove your assumption before you burn customer trust?",
        ]),
        probeAnswersJson: JSON.stringify([
          "Saying 'would consider' is not the same as actually signing a bigger invoice — people often underestimate their monthly usage until they see the bill, and teams with shared seats could defect.",
          "Annual contracts cannot just be repriced mid-term, and our support team would get flooded with billing disputes during migration.",
          "We could pilot usage-based pricing only with 15% of new signups for 30 days and measure checkout conversion and billing support tickets.",
        ]),
        revision:
          "Do not switch all existing accounts next quarter. First, separate the data from our assumptions: the 20-customer poll only captures stated intent, not real willingness to pay, and assumes heavy users stay put rather than moving to a competitor with predictable flat billing. Annual contract lock-ins and support capacity during billing disputes are also real constraints. The highest-impact risk is unexpected churn among our most active mid-tier teams. Recommendation: run a 30-day cohort test on 15% of new signups (or cap overages with a transparent tier) while tracking conversion, bill predictability complaints, and infra cost per account before touching legacy plans.",
        aiScoresJson: JSON.stringify(SEED_AI_EVALUATION),
        finalScoresJson: JSON.stringify(finalScores),
        aiSource: "seed",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5),
        completedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 4),
      },
    });

    await prisma.override.create({
      data: {
        attemptId: attempt.id,
        coachId: asha.id,
        criterionKey: overrideRecord.criterionKey,
        stage: overrideRecord.stage,
        previousScore: overrideRecord.previousScore,
        newScore: overrideRecord.newScore,
        reason: overrideRecord.reason,
      },
    });

    await prisma.coachNote.create({
      data: {
        attemptId: attempt.id,
        coachId: asha.id,
        content:
          "Good catch pivoting to a 30-day cohort test. Next round, make sure to name the exact stop/go threshold upfront (e.g., if conversion drops >10%, pause).",
      },
    });
  }

  console.log("Seed complete. Demo users: Asha (COACH: asha@relay.demo), Ravi (LEARNER: ravi@relay.demo)");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
