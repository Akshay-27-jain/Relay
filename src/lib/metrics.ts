import type { AttemptEvaluation, CriterionScore, IntentCardContent } from "./schemas";

export interface ScoreOverrideRecord {
  criterionKey: string;
  stage: string; // "FIRST_DRAFT" | "REVISION"
  previousScore: number;
  newScore: number;
  reason?: string;
}

export interface CompletedAttemptMetricInput {
  id: string;
  challengeType: string; // "BASELINE" | "PARALLEL" | "FOLLOWUP"
  roundNumber: number;
  title: string;
  completedAt: string;
  aiScores: AttemptEvaluation;
  finalScores: AttemptEvaluation;
  overrides: ScoreOverrideRecord[];
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function averageScores(scores: CriterionScore[]): number {
  if (scores.length === 0) return 0;
  const total = scores.reduce((acc, s) => acc + s.score, 0);
  return round2(total / scores.length);
}

export function applyOverridesToEvaluation(
  aiEvaluation: AttemptEvaluation,
  overrides: ScoreOverrideRecord[]
): AttemptEvaluation {
  const firstDraftMap = new Map(
    aiEvaluation.firstDraftScores.map((s) => [s.criterionKey, { ...s }])
  );
  const revisedMap = new Map(
    aiEvaluation.revisedScores.map((s) => [s.criterionKey, { ...s }])
  );

  for (const ov of overrides) {
    const target = ov.stage === "FIRST_DRAFT" ? firstDraftMap : revisedMap;
    const existing = target.get(ov.criterionKey);
    if (existing) {
      target.set(ov.criterionKey, {
        ...existing,
        score: ov.newScore,
      });
    }
  }

  return {
    ...aiEvaluation,
    firstDraftScores: Array.from(firstDraftMap.values()),
    revisedScores: Array.from(revisedMap.values()),
  };
}

export function computeRevisionLift(evaluation: AttemptEvaluation): number {
  const firstAvg = averageScores(evaluation.firstDraftScores);
  const revAvg = averageScores(evaluation.revisedScores);
  return round2(revAvg - firstAvg);
}

export function computeCriterionRevisionLift(evaluation: AttemptEvaluation) {
  const firstMap = new Map(
    evaluation.firstDraftScores.map((s) => [s.criterionKey, s.score])
  );
  return evaluation.revisedScores.map((rev) => {
    const first = firstMap.get(rev.criterionKey) ?? rev.score;
    return {
      criterionKey: rev.criterionKey,
      firstDraftScore: first,
      revisedScore: rev.score,
      lift: round2(rev.score - first),
    };
  });
}

export interface OverrideRateResult {
  overriddenCount: number;
  totalScoredCriteria: number;
  ratePercent: number;
}

/**
 * Override rate = distinct overridden (attempt, stage, criterion) pairs
 * divided by total AI-scored criteria slots across completed attempts
 * (4 first-draft + 4 revised = 8 slots per attempt, or 4 revision-only slots
 * if stage filtering is requested). We count revision + first-draft slots
 * transparently so calibration reflects every AI judgment a coach can adjust.
 */
export function computeOverrideRate(
  attempts: Array<{ id: string; aiScores: AttemptEvaluation; overrides: ScoreOverrideRecord[] }>,
  mode: "all_slots" | "revision_only" = "revision_only"
): OverrideRateResult {
  let overriddenCount = 0;
  let totalScoredCriteria = 0;

  for (const attempt of attempts) {
    if (mode === "revision_only") {
      totalScoredCriteria += attempt.aiScores.revisedScores.length;
      const distinct = new Set(
        attempt.overrides
          .filter((o) => o.stage === "REVISION")
          .map((o) => o.criterionKey)
      );
      overriddenCount += distinct.size;
    } else {
      totalScoredCriteria +=
        attempt.aiScores.firstDraftScores.length +
        attempt.aiScores.revisedScores.length;
      const distinct = new Set(
        attempt.overrides.map((o) => `${o.stage}:${o.criterionKey}`)
      );
      overriddenCount += distinct.size;
    }
  }

  if (totalScoredCriteria === 0) {
    return { overriddenCount: 0, totalScoredCriteria: 0, ratePercent: 0 };
  }

  return {
    overriddenCount,
    totalScoredCriteria,
    ratePercent: round2((overriddenCount / totalScoredCriteria) * 100),
  };
}

export function computeImprovementSummary(
  completedAttempts: CompletedAttemptMetricInput[],
  card: IntentCardContent | null
) {
  const sorted = [...completedAttempts].sort(
    (a, b) => a.roundNumber - b.roundNumber || a.completedAt.localeCompare(b.completedAt)
  );

  const attemptSeries = sorted.map((a) => {
    const firstDraftAvg = averageScores(a.finalScores.firstDraftScores);
    const revisedAvg = averageScores(a.finalScores.revisedScores);
    return {
      attemptId: a.id,
      label: `R${a.roundNumber} · ${a.challengeType === "BASELINE" ? "Baseline" : a.challengeType === "PARALLEL" ? "Parallel" : "Follow-up"}`,
      shortLabel: `R${a.roundNumber}`,
      title: a.title,
      challengeType: a.challengeType,
      roundNumber: a.roundNumber,
      firstDraftAvg,
      revisedAvg,
      revisionLift: round2(revisedAvg - firstDraftAvg),
      overrideCount: a.overrides.length,
    };
  });

  const baselineAttempt =
    sorted.find((a) => a.challengeType === "BASELINE") ?? sorted[0] ?? null;
  const latestAttempt = sorted[sorted.length - 1] ?? null;

  const criterionComparison = (card?.rubric ?? []).map((criterion) => {
    const baselineRev =
      baselineAttempt?.finalScores.revisedScores.find(
        (s) => s.criterionKey === criterion.key
      )?.score ?? 0;
    const baselineFirst =
      baselineAttempt?.finalScores.firstDraftScores.find(
        (s) => s.criterionKey === criterion.key
      )?.score ?? 0;
    const latestRev =
      latestAttempt?.finalScores.revisedScores.find(
        (s) => s.criterionKey === criterion.key
      )?.score ?? 0;
    const latestFirst =
      latestAttempt?.finalScores.firstDraftScores.find(
        (s) => s.criterionKey === criterion.key
      )?.score ?? 0;

    return {
      criterionKey: criterion.key,
      name: criterion.name,
      baselineFirst,
      baselineRevised: baselineRev,
      latestFirst,
      latestRevised: latestRev,
      deltaRevised: round2(latestRev - baselineRev),
      deltaFirst: round2(latestFirst - baselineFirst),
    };
  });

  const avgRevisionLift =
    attemptSeries.length > 0
      ? round2(
          attemptSeries.reduce((sum, item) => sum + item.revisionLift, 0) /
            attemptSeries.length
        )
      : 0;

  const firstDraftTrendDelta =
    attemptSeries.length >= 2
      ? round2(
          attemptSeries[attemptSeries.length - 1].firstDraftAvg -
            attemptSeries[0].firstDraftAvg
        )
      : 0;

  const latestFirstDraftAvg =
    attemptSeries.length > 0
      ? attemptSeries[attemptSeries.length - 1].firstDraftAvg
      : 0;

  const latestRevisedAvg =
    attemptSeries.length > 0
      ? attemptSeries[attemptSeries.length - 1].revisedAvg
      : 0;

  const overrideRate = computeOverrideRate(
    sorted.map((a) => ({
      id: a.id,
      aiScores: a.aiScores,
      overrides: a.overrides,
    })),
    "revision_only"
  );

  return {
    totalCompleted: sorted.length,
    attemptSeries,
    criterionComparison,
    avgRevisionLift,
    firstDraftTrendDelta,
    latestFirstDraftAvg,
    latestRevisedAvg,
    overrideRate,
    baselineAttemptId: baselineAttempt?.id ?? null,
    latestAttemptId: latestAttempt?.id ?? null,
  };
}
