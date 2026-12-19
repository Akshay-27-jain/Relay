import { prisma } from "./db";
import { ensureDemoPairing } from "./auth";
import { safeJsonParse } from "./json";
import {
  applyOverridesToEvaluation,
  computeImprovementSummary,
  type CompletedAttemptMetricInput,
} from "./metrics";
import type { AttemptEvaluation, IntentCardContent } from "./schemas";

export interface SerializedAttemptSummary {
  id: string;
  challengeId: string;
  challengeTitle: string;
  challengeType: string;
  roundNumber: number;
  status: string;
  aiSource: string | null;
  createdAt: string;
  completedAt: string | null;
  firstDraftAvg: number | null;
  revisedAvg: number | null;
  revisionLift: number | null;
  overrideCount: number;
  noteCount: number;
}

export async function getActiveIntentCardForPairing(pairingId: string) {
  const approved = await prisma.intentCard.findFirst({
    where: {
      brief: { pairingId },
      status: "APPROVED",
    },
    include: { brief: true },
    orderBy: [{ approvedAt: "desc" }, { updatedAt: "desc" }],
  });
  if (approved) return approved;

  return prisma.intentCard.findFirst({
    where: {
      brief: { pairingId },
    },
    include: { brief: true },
    orderBy: { updatedAt: "desc" },
  });
}

export async function getCoachDashboardData(user: { id: string; name: string; email: string; role: string }) {
  const pairing = await ensureDemoPairing(user);
  if (!pairing) {
    return {
      pairing: null,
      intentCards: [],
      activeIntentCard: null,
      attempts: [],
      metrics: computeImprovementSummary([], null),
    };
  }

  const intentCardsRaw = await prisma.intentCard.findMany({
    where: { brief: { pairingId: pairing.id } },
    include: {
      brief: true,
      _count: { select: { challenges: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  const intentCards = intentCardsRaw.map((ic) => ({
    id: ic.id,
    status: ic.status,
    approvedAt: ic.approvedAt?.toISOString() ?? null,
    createdAt: ic.createdAt.toISOString(),
    updatedAt: ic.updatedAt.toISOString(),
    challengeCount: ic._count.challenges,
    brief: {
      id: ic.brief.id,
      skill: ic.brief.skill,
      coachingStyle: ic.brief.coachingStyle,
      intentStatement: ic.brief.intentStatement,
    },
    card: safeJsonParse<IntentCardContent | null>(ic.cardJson, null),
  }));

  const activeCardRecord =
    intentCards.find((ic) => ic.status === "APPROVED") ?? intentCards[0] ?? null;

  const attemptsRaw = await prisma.attempt.findMany({
    where: {
      learnerId: pairing.learnerId,
      challenge: {
        intentCard: {
          brief: { pairingId: pairing.id },
        },
      },
    },
    include: {
      challenge: true,
      overrides: true,
      notes: true,
    },
    orderBy: { createdAt: "desc" },
  });

  const completedMetricInputs: CompletedAttemptMetricInput[] = [];
  const attempts: SerializedAttemptSummary[] = attemptsRaw.map((a) => {
    const aiScores = safeJsonParse<AttemptEvaluation | null>(a.aiScoresJson, null);
    const effective = aiScores
      ? applyOverridesToEvaluation(
          aiScores,
          a.overrides.map((o) => ({
            criterionKey: o.criterionKey,
            stage: o.stage,
            previousScore: o.previousScore,
            newScore: o.newScore,
            reason: o.reason,
          }))
        )
      : null;

    const firstAvg = effective
      ? Math.round(
          (effective.firstDraftScores.reduce((s, x) => s + x.score, 0) /
            Math.max(1, effective.firstDraftScores.length)) *
            100
        ) / 100
      : null;
    const revAvg = effective
      ? Math.round(
          (effective.revisedScores.reduce((s, x) => s + x.score, 0) /
            Math.max(1, effective.revisedScores.length)) *
            100
        ) / 100
      : null;

    if (a.status === "COMPLETED" && aiScores && effective) {
      completedMetricInputs.push({
        id: a.id,
        challengeType: a.challenge.type,
        roundNumber: a.challenge.roundNumber,
        title: a.challenge.title,
        completedAt: (a.completedAt ?? a.createdAt).toISOString(),
        aiScores,
        finalScores: effective,
        overrides: a.overrides.map((o) => ({
          criterionKey: o.criterionKey,
          stage: o.stage,
          previousScore: o.previousScore,
          newScore: o.newScore,
          reason: o.reason,
        })),
      });
    }

    return {
      id: a.id,
      challengeId: a.challengeId,
      challengeTitle: a.challenge.title,
      challengeType: a.challenge.type,
      roundNumber: a.challenge.roundNumber,
      status: a.status,
      aiSource: a.aiSource,
      createdAt: a.createdAt.toISOString(),
      completedAt: a.completedAt?.toISOString() ?? null,
      firstDraftAvg: firstAvg,
      revisedAvg: revAvg,
      revisionLift: firstAvg !== null && revAvg !== null ? Math.round((revAvg - firstAvg) * 100) / 100 : null,
      overrideCount: a.overrides.length,
      noteCount: a.notes.length,
    };
  });

  const approvedCard =
    intentCards.find((ic) => ic.status === "APPROVED")?.card ??
    activeCardRecord?.card ??
    null;

  const metrics = computeImprovementSummary(completedMetricInputs, approvedCard);

  return {
    pairing: {
      id: pairing.id,
      coach: { id: pairing.coach.id, name: pairing.coach.name, email: pairing.coach.email },
      learner: { id: pairing.learner.id, name: pairing.learner.name, email: pairing.learner.email },
    },
    intentCards,
    activeIntentCard: activeCardRecord,
    attempts,
    metrics,
  };
}

export async function getLearnerDashboardData(user: { id: string; name: string; email: string; role: string }) {
  const pairing = await ensureDemoPairing(user);
  if (!pairing) {
    return {
      pairing: null,
      approvedCard: null,
      challenges: [],
      activeAttempt: null,
      metrics: computeImprovementSummary([], null),
    };
  }

  const approvedCardRaw = await prisma.intentCard.findFirst({
    where: {
      brief: { pairingId: pairing.id },
      status: "APPROVED",
    },
    include: { brief: true },
    orderBy: [{ approvedAt: "desc" }, { updatedAt: "desc" }],
  });

  const approvedCard = approvedCardRaw
    ? {
        id: approvedCardRaw.id,
        status: approvedCardRaw.status,
        approvedAt: approvedCardRaw.approvedAt?.toISOString() ?? null,
        card: safeJsonParse<IntentCardContent | null>(approvedCardRaw.cardJson, null),
      }
    : null;

  const challengesRaw = approvedCardRaw
    ? await prisma.challenge.findMany({
        where: { intentCardId: approvedCardRaw.id },
        include: {
          attempts: {
            where: { learnerId: user.id },
            include: { overrides: true, notes: true },
            orderBy: { createdAt: "desc" },
          },
        },
        orderBy: { roundNumber: "desc" },
      })
    : [];

  const completedMetricInputs: CompletedAttemptMetricInput[] = [];

  const challenges = challengesRaw.map((c) => {
    const attempt = c.attempts[0] ?? null;
    const aiScores = attempt ? safeJsonParse<AttemptEvaluation | null>(attempt.aiScoresJson, null) : null;
    const effective =
      attempt && aiScores
        ? applyOverridesToEvaluation(
            aiScores,
            attempt.overrides.map((o) => ({
              criterionKey: o.criterionKey,
              stage: o.stage,
              previousScore: o.previousScore,
              newScore: o.newScore,
              reason: o.reason,
            }))
          )
        : null;

    if (attempt && attempt.status === "COMPLETED" && aiScores && effective) {
      completedMetricInputs.push({
        id: attempt.id,
        challengeType: c.type,
        roundNumber: c.roundNumber,
        title: c.title,
        completedAt: (attempt.completedAt ?? attempt.createdAt).toISOString(),
        aiScores,
        finalScores: effective,
        overrides: attempt.overrides.map((o) => ({
          criterionKey: o.criterionKey,
          stage: o.stage,
          previousScore: o.previousScore,
          newScore: o.newScore,
          reason: o.reason,
        })),
      });
    }

    const firstAvg = effective
      ? Math.round(
          (effective.firstDraftScores.reduce((s, x) => s + x.score, 0) /
            Math.max(1, effective.firstDraftScores.length)) *
            100
        ) / 100
      : null;
    const revAvg = effective
      ? Math.round(
          (effective.revisedScores.reduce((s, x) => s + x.score, 0) /
            Math.max(1, effective.revisedScores.length)) *
            100
        ) / 100
      : null;

    return {
      id: c.id,
      type: c.type,
      roundNumber: c.roundNumber,
      title: c.title,
      scenario: c.scenario,
      promptQuestion: c.promptQuestion,
      aiSource: c.aiSource,
      contextUsed: safeJsonParse<Record<string, unknown> | null>(c.contextUsedJson, null),
      createdAt: c.createdAt.toISOString(),
      attempt: attempt
        ? {
            id: attempt.id,
            status: attempt.status,
            firstDraftAvg: firstAvg,
            revisedAvg: revAvg,
            revisionLift:
              firstAvg !== null && revAvg !== null ? Math.round((revAvg - firstAvg) * 100) / 100 : null,
            noteCount: attempt.notes.length,
            overrideCount: attempt.overrides.length,
            completedAt: attempt.completedAt?.toISOString() ?? null,
          }
        : null,
    };
  });

  const activeAttempt =
    challenges.find((c) => !c.attempt || c.attempt.status !== "COMPLETED") ?? null;

  const metrics = computeImprovementSummary(
    completedMetricInputs,
    approvedCard?.card ?? null
  );

  return {
    pairing: {
      id: pairing.id,
      coach: { id: pairing.coach.id, name: pairing.coach.name, email: pairing.coach.email },
      learner: { id: pairing.learner.id, name: pairing.learner.name, email: pairing.learner.email },
    },
    approvedCard,
    challenges,
    activeAttempt,
    metrics,
  };
}
