import test from "node:test";
import assert from "node:assert/strict";
import {
  IntentCardContentSchema,
  validateEvaluationAgainstCard,
  type IntentCardContent,
} from "../src/lib/schemas";
import { extractJsonObject } from "../src/lib/json";

const SAMPLE_CARD: IntentCardContent = {
  skill: "spotting_assumptions",
  skillLabel: "Spotting Assumptions",
  plainLanguageIntent:
    "Help the learner surface unstated premises and test the riskiest assumption before committing.",
  probingStyle: "Challenging yet respectful Socratic questions anchored in the draft.",
  dontDoList: ["Do not give the answer directly", "Do not lecture"],
  rubric: [
    {
      key: "assumption_identification",
      name: "Assumption Identification",
      description: "Surfaces unstated premises driving the recommendation.",
      levels: {
        "1": "Names zero unstated assumptions in the draft.",
        "2": "Mentions one vague assumption without linking it.",
        "3": "Identifies two concrete load-bearing assumptions.",
        "4": "Separates critical assumptions and links them to outcomes.",
      },
    },
    {
      key: "hidden_constraints",
      name: "Hidden Constraint Awareness",
      description: "Spots unmentioned team or customer constraints.",
      levels: {
        "1": "Ignores operational or timeline constraints completely.",
        "2": "Mentions vague resource limits without specifics.",
        "3": "Names concrete missing execution constraints.",
        "4": "Explains how interacting constraints alter options.",
      },
    },
    {
      key: "risk_prioritization",
      name: "Risk Prioritization",
      description: "Ranks assumptions by downside impact and reversibility.",
      levels: {
        "1": "Lists concerns flatly without prioritization.",
        "2": "Picks a concern intuitively without comparison.",
        "3": "Ranks riskiest assumption by clear impact lens.",
        "4": "Distinguishes reversible bets from one-way doors.",
      },
    },
    {
      key: "verification_plan",
      name: "Verification Plan",
      description: "Proposes fast falsifiable checks before rollout.",
      levels: {
        "1": "Commits immediately with no testable step.",
        "2": "Suggests broad research with no signal.",
        "3": "Proposes bounded test for riskiest assumption.",
        "4": "Defines fast test with clear pass/fail thresholds.",
      },
    },
  ],
};

test("IntentCardContentSchema accepts a valid 4-criterion Intent Card", () => {
  const result = IntentCardContentSchema.safeParse(SAMPLE_CARD);
  assert.equal(result.success, true);
});

test("IntentCardContentSchema rejects rubric with fewer than 4 criteria", () => {
  const invalid = { ...SAMPLE_CARD, rubric: SAMPLE_CARD.rubric.slice(0, 3) };
  const result = IntentCardContentSchema.safeParse(invalid);
  assert.equal(result.success, false);
});

test("validateEvaluationAgainstCard accepts valid scoring JSON matching rubric keys", () => {
  const evalPayload = {
    firstDraftScores: [
      { criterionKey: "assumption_identification", score: 2, reasoningMoveEvidence: "Named one premise briefly." },
      { criterionKey: "hidden_constraints", score: 1, reasoningMoveEvidence: "Ignored billing contract limits." },
      { criterionKey: "risk_prioritization", score: 1, reasoningMoveEvidence: "Did not rank riskiest unknown." },
      { criterionKey: "verification_plan", score: 2, reasoningMoveEvidence: "Suggested asking sales broadly." },
    ],
    revisedScores: [
      { criterionKey: "assumption_identification", score: 3, reasoningMoveEvidence: "Separated survey intent from real spend." },
      { criterionKey: "hidden_constraints", score: 2, reasoningMoveEvidence: "Noted support capacity for migration." },
      { criterionKey: "risk_prioritization", score: 3, reasoningMoveEvidence: "Prioritized power-user churn risk." },
      { criterionKey: "verification_plan", score: 3, reasoningMoveEvidence: "Proposed 30-day cohort test with metrics." },
    ],
    summaryFeedback: "Clear jump between first draft and revision on assumptions and verification.",
    strengths: ["Turned a full launch into a bounded 30-day cohort test."],
    nextFocus: "State exact stop/go thresholds in your first draft next round.",
  };

  const result = validateEvaluationAgainstCard(evalPayload, SAMPLE_CARD);
  assert.equal(result.ok, true);
});

test("validateEvaluationAgainstCard rejects out-of-range scores", () => {
  const evalPayload = {
    firstDraftScores: [
      { criterionKey: "assumption_identification", score: 5, reasoningMoveEvidence: "Invalid score above 4." },
      { criterionKey: "hidden_constraints", score: 1, reasoningMoveEvidence: "Ignored billing contract limits." },
      { criterionKey: "risk_prioritization", score: 1, reasoningMoveEvidence: "Did not rank riskiest unknown." },
      { criterionKey: "verification_plan", score: 2, reasoningMoveEvidence: "Suggested asking sales broadly." },
    ],
    revisedScores: [
      { criterionKey: "assumption_identification", score: 3, reasoningMoveEvidence: "Separated survey intent." },
      { criterionKey: "hidden_constraints", score: 2, reasoningMoveEvidence: "Noted support capacity." },
      { criterionKey: "risk_prioritization", score: 3, reasoningMoveEvidence: "Prioritized churn risk." },
      { criterionKey: "verification_plan", score: 3, reasoningMoveEvidence: "Proposed 30-day test." },
    ],
    summaryFeedback: "Clear jump between first draft and revision on assumptions.",
    strengths: ["Bounded cohort test."],
    nextFocus: "State stop/go thresholds upfront.",
  };

  const result = validateEvaluationAgainstCard(evalPayload, SAMPLE_CARD);
  assert.equal(result.ok, false);
});

test("validateEvaluationAgainstCard rejects mismatched or duplicate criterion keys", () => {
  const evalPayload = {
    firstDraftScores: [
      { criterionKey: "unknown_key", score: 2, reasoningMoveEvidence: "Wrong criterion key here." },
      { criterionKey: "hidden_constraints", score: 1, reasoningMoveEvidence: "Ignored billing contract limits." },
      { criterionKey: "risk_prioritization", score: 1, reasoningMoveEvidence: "Did not rank riskiest unknown." },
      { criterionKey: "verification_plan", score: 2, reasoningMoveEvidence: "Suggested asking sales broadly." },
    ],
    revisedScores: [
      { criterionKey: "assumption_identification", score: 3, reasoningMoveEvidence: "Separated survey intent." },
      { criterionKey: "assumption_identification", score: 2, reasoningMoveEvidence: "Duplicate key here." },
      { criterionKey: "risk_prioritization", score: 3, reasoningMoveEvidence: "Prioritized churn risk." },
      { criterionKey: "verification_plan", score: 3, reasoningMoveEvidence: "Proposed 30-day test." },
    ],
    summaryFeedback: "Clear jump between first draft and revision on assumptions.",
    strengths: ["Bounded cohort test."],
    nextFocus: "State stop/go thresholds upfront.",
  };

  const result = validateEvaluationAgainstCard(evalPayload, SAMPLE_CARD);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.match(result.error, /unknown criterionKey/i);
  }
});

test("extractJsonObject extracts clean JSON from fenced markdown blocks", () => {
  const raw = '```json\n{"score": 3, "ok": true}\n```';
  const extracted = extractJsonObject(raw);
  assert.deepEqual(JSON.parse(extracted), { score: 3, ok: true });
});
