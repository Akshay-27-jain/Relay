import test from "node:test";
import assert from "node:assert/strict";
import {
  applyOverridesToEvaluation,
  averageScores,
  computeCriterionRevisionLift,
  computeImprovementSummary,
  computeOverrideRate,
  computeRevisionLift,
} from "../src/lib/metrics";
import type { AttemptEvaluation, IntentCardContent } from "../src/lib/schemas";

const CARD: IntentCardContent = {
  skill: "spotting_assumptions",
  skillLabel: "Spotting Assumptions",
  plainLanguageIntent: "Surface unstated premises and test the riskiest unknown.",
  probingStyle: "Challenging yet respectful.",
  dontDoList: ["Do not give the answer directly"],
  rubric: [
    {
      key: "c1",
      name: "Assumptions",
      description: "Names unstated premises.",
      levels: { "1": "None named.", "2": "One vague.", "3": "Two concrete.", "4": "Ranked load-bearing." },
    },
    {
      key: "c2",
      name: "Constraints",
      description: "Names hidden limits.",
      levels: { "1": "None named.", "2": "Vague limits.", "3": "Specific limits.", "4": "Interacting limits." },
    },
    {
      key: "c3",
      name: "Risk",
      description: "Prioritizes downside risk.",
      levels: { "1": "Flat list.", "2": "Intuitive pick.", "3": "Impact lens.", "4": "Reversibility lens." },
    },
    {
      key: "c4",
      name: "Verification",
      description: "Designs fast test.",
      levels: { "1": "No test.", "2": "Broad check.", "3": "Bounded test.", "4": "Pass/fail threshold." },
    },
  ],
};

function makeEval(first: [number, number, number, number], rev: [number, number, number, number]): AttemptEvaluation {
  const keys = ["c1", "c2", "c3", "c4"];
  return {
    firstDraftScores: keys.map((k, i) => ({
      criterionKey: k,
      score: first[i],
      reasoningMoveEvidence: `First draft evidence for ${k}`,
    })),
    revisedScores: keys.map((k, i) => ({
      criterionKey: k,
      score: rev[i],
      reasoningMoveEvidence: `Revised evidence for ${k}`,
    })),
    summaryFeedback: "Solid reasoning shift after Socratic probing.",
    strengths: ["Named assumptions clearly"],
    nextFocus: "Define clear pass/fail criteria upfront.",
  };
}

test("averageScores and computeRevisionLift calculate exact lifts", () => {
  const evaluation = makeEval([1, 2, 1, 2], [3, 3, 2, 4]);
  assert.equal(averageScores(evaluation.firstDraftScores), 1.5);
  assert.equal(averageScores(evaluation.revisedScores), 3);
  assert.equal(computeRevisionLift(evaluation), 1.5);
});

test("computeCriterionRevisionLift reports per-criterion delta", () => {
  const evaluation = makeEval([2, 1, 3, 2], [3, 3, 2, 4]);
  const per = computeCriterionRevisionLift(evaluation);
  assert.deepEqual(
    per.map((p) => p.lift),
    [1, 2, -1, 2]
  );
});

test("applyOverridesToEvaluation replaces only targeted stage & criterion without mutating input", () => {
  const aiEval = makeEval([2, 1, 1, 2], [3, 2, 3, 3]);
  const updated = applyOverridesToEvaluation(aiEval, [
    { criterionKey: "c2", stage: "REVISION", previousScore: 2, newScore: 4, reason: "Strong catch in probes." },
  ]);

  assert.equal(aiEval.revisedScores.find((s) => s.criterionKey === "c2")?.score, 2);
  assert.equal(updated.revisedScores.find((s) => s.criterionKey === "c2")?.score, 4);
  assert.equal(updated.firstDraftScores.find((s) => s.criterionKey === "c2")?.score, 1);
});

test("computeOverrideRate calculates deduplicated calibration percentage", () => {
  const eval1 = makeEval([2, 1, 1, 2], [3, 2, 3, 3]);
  const eval2 = makeEval([2, 2, 2, 3], [3, 3, 3, 4]);

  const result = computeOverrideRate(
    [
      {
        id: "a1",
        aiScores: eval1,
        overrides: [
          { criterionKey: "c2", stage: "REVISION", previousScore: 2, newScore: 3 },
          { criterionKey: "c2", stage: "REVISION", previousScore: 2, newScore: 4 }, // duplicate slot
        ],
      },
      {
        id: "a2",
        aiScores: eval2,
        overrides: [
          { criterionKey: "c4", stage: "REVISION", previousScore: 4, newScore: 3 },
        ],
      },
    ],
    "revision_only"
  );

  assert.equal(result.overriddenCount, 2);
  assert.equal(result.totalScoredCriteria, 8);
  assert.equal(result.ratePercent, 25);
});

test("computeImprovementSummary computes baseline vs latest, avg lift, and first-draft trend", () => {
  const round1Ai = makeEval([1, 2, 1, 2], [2, 2, 3, 3]); // first avg 1.5, rev avg 2.5
  const round1Final = applyOverridesToEvaluation(round1Ai, [
    { criterionKey: "c2", stage: "REVISION", previousScore: 2, newScore: 3 },
  ]); // rev avg 2.75, lift 1.25

  const round2Ai = makeEval([2, 3, 2, 3], [3, 4, 3, 4]); // first avg 2.5, rev avg 3.5, lift 1.0

  const summary = computeImprovementSummary(
    [
      {
        id: "r1",
        challengeType: "BASELINE",
        roundNumber: 1,
        title: "Round 1",
        completedAt: "2026-01-01T10:00:00.000Z",
        aiScores: round1Ai,
        finalScores: round1Final,
        overrides: [{ criterionKey: "c2", stage: "REVISION", previousScore: 2, newScore: 3 }],
      },
      {
        id: "r2",
        challengeType: "PARALLEL",
        roundNumber: 2,
        title: "Round 2",
        completedAt: "2026-01-02T10:00:00.000Z",
        aiScores: round2Ai,
        finalScores: round2Ai,
        overrides: [],
      },
    ],
    CARD
  );

  assert.equal(summary.totalCompleted, 2);
  assert.equal(summary.firstDraftTrendDelta, 1); // 2.5 - 1.5
  assert.equal(summary.avgRevisionLift, 1.13); // (1.25 + 1.0) / 2 rounded
  assert.equal(summary.overrideRate.ratePercent, 12.5); // 1 of 8
  assert.equal(summary.criterionComparison[0].deltaRevised, 1); // 3 - 2
  assert.equal(summary.criterionComparison[1].baselineRevised, 3); // reflects coach override
});

test("computeImprovementSummary handles zero completed attempts safely", () => {
  const summary = computeImprovementSummary([], CARD);
  assert.equal(summary.totalCompleted, 0);
  assert.equal(summary.avgRevisionLift, 0);
  assert.equal(summary.firstDraftTrendDelta, 0);
  assert.equal(summary.overrideRate.ratePercent, 0);
});
