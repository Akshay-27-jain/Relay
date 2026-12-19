import type { IntentCardContent } from "../schemas";
import { getCoachingStyleById, getSkillById } from "../skills";

const SAFETY_BOUNDARY = `
STRICT SAFETY & SCOPE RULES:
- Workplace, product, operations, or business reasoning scenarios ONLY.
- NEVER provide medical, therapeutic, psychological, legal, or personal-life advice.
- Output ONLY a single valid JSON object matching the requested schema. No markdown commentary outside JSON.
`.trim();

/**
 * Fixed system context included in EVERY post-approval AI call so the Coach's
 * approved intent stays intact across challenges, probes, scoring, and feedback.
 */
export function buildIntentCardSystemContext(card: IntentCardContent): string {
  return `You are Relay, an AI thinking-coach intermediary. The human coach and human learner NEVER communicate directly. Your sole job is to preserve and operationalize the coach's APPROVED Intent Card below.

${SAFETY_BOUNDARY}

APPROVED INTENT CARD (FIXED SYSTEM CONTEXT — DO NOT VIOLATE):
${JSON.stringify(card, null, 2)}

RULES:
- Honor the probingStyle strictly when wording questions or feedback.
- Strictly avoid EVERY item listed in dontDoList.
- Score and reason ONLY against the 4 rubric criteria above.
- Do NOT reward length, polished prose, buzzwords, or confident tone; reward explicit reasoning moves.`;
}

export function buildIntentCardGenerationPrompt(brief: {
  skill: string;
  intentStatement: string;
  goodLooksLike: string;
  coachingStyle: string;
  dontDoList: string[];
}) {
  const skillDef = getSkillById(brief.skill);
  const styleDef = getCoachingStyleById(brief.coachingStyle);

  const systemInstruction = `You are Relay, an AI coaching architect that translates a human coach's brief into a structured, reviewable Intent Card JSON.

${SAFETY_BOUNDARY}`;

  const prompt = `Convert this Coaching Brief into a structured Intent Card JSON.

BRIEF:
- Target Thinking Skill ID: "${skillDef.id}"
- Target Thinking Skill Label: "${skillDef.label}"
- Coach Intent Statement: "${brief.intentStatement}"
- What Good Looks Like: "${brief.goodLooksLike}"
- Preferred Coaching Style: "${styleDef.label}" (${styleDef.description})
- Coach's "Don't Do" List: ${JSON.stringify(brief.dontDoList)}

Return a JSON object with EXACTLY these fields:
{
  "skill": "${skillDef.id}",
  "skillLabel": "${skillDef.label}",
  "plainLanguageIntent": "Clear 2-3 sentence restatement of what the coach wants the learner to improve, in plain language.",
  "probingStyle": "Concise operational guidance for how AI probes and feedback should sound in the coach's style.",
  "dontDoList": ["array preserving all coach don't-do items plus any crucial guardrails"],
  "rubric": [
    {
      "key": "lowercase_snake_case_key",
      "name": "Criterion Name",
      "description": "What reasoning move this criterion measures.",
      "levels": {
        "1": "Descriptor for Emerging (level 1)",
        "2": "Descriptor for Developing (level 2)",
        "3": "Descriptor for Proficient (level 3)",
        "4": "Descriptor for Strong (level 4)"
      }
    }
  ]
}

Requirements:
- "rubric" MUST contain EXACTLY 4 distinct criteria directly tied to "${skillDef.label}" and the coach's intent.
- Each criterion key must be unique lowercase snake_case.
- Level descriptors must describe observable reasoning moves (NOT writing style, word count, or polish).
- Suggested criteria starting points (adapt freely to fit the coach's intent): ${skillDef.suggestedCriteria.join(", ")}.`;

  return { systemInstruction, prompt };
}

export function buildChallengeGenerationPrompt(params: {
  card: IntentCardContent;
  type: "BASELINE" | "PARALLEL" | "FOLLOWUP";
  roundNumber: number;
  previousTitles: string[];
  recentCoachNotes: string[];
  recentOverrides: Array<{
    criterionKey: string;
    previousScore: number;
    newScore: number;
    reason: string;
  }>;
}) {
  const systemInstruction = buildIntentCardSystemContext(params.card);

  const calibrationContext =
    params.recentCoachNotes.length > 0 || params.recentOverrides.length > 0
      ? `
COACH CALIBRATION SIGNALS FROM PRIOR ATTEMPTS (incorporate subtly into scenario design without naming the coach or revealing scores):
- Coach Notes: ${JSON.stringify(params.recentCoachNotes)}
- Coach Score Overrides: ${JSON.stringify(params.recentOverrides)}
`
      : "";

  const prompt = `Generate a realistic, concise workplace/business reasoning challenge matched to the approved Intent Card.

CHALLENGE TYPE: ${params.type} (Round ${params.roundNumber})
${
  params.type === "BASELINE"
    ? "Design a clean diagnostic baseline scenario that gives the learner room to show their natural reasoning habits."
    : params.type === "PARALLEL"
    ? "Design a PARALLEL-DIFFICULTY scenario in a DIFFERENT workplace domain so we can fairly compare thinking improvement against the Baseline using the exact same rubric."
    : "Design a slightly richer FOLLOW-UP scenario that pressures the specific reasoning gaps flagged in coach notes/overrides."
}
AVOID repeating these previous scenario titles/settings: ${JSON.stringify(params.previousTitles)}
${calibrationContext}

Return a JSON object with EXACTLY these fields:
{
  "title": "Short memorable scenario title (5-10 words)",
  "scenario": "Concrete 110-190 word workplace memo or situation with realistic constraints, partial data, and tension (no obvious right answer).",
  "promptQuestion": "One crisp question asking the learner for their recommendation and reasoning.",
  "difficultyNote": "Short 1-sentence internal note on why this matches the round difficulty."
}`;

  return { systemInstruction, prompt };
}

export function buildProbesGenerationPrompt(params: {
  card: IntentCardContent;
  scenarioTitle: string;
  scenario: string;
  promptQuestion: string;
  firstDraft: string;
}) {
  const systemInstruction = buildIntentCardSystemContext(params.card);

  const prompt = `The learner has submitted their FIRST DRAFT answer to the workplace scenario below.
Generate 2 to 3 Socratic probing questions strictly in the coach's probingStyle.

CRITICAL RULES:
- DO NOT give the answer, suggest a solution, or write a recommendation.
- DO NOT lecture or explain concepts.
- DO NOT praise excessively or use filler.
- Target specific gaps, unstated leaps, or weak links in the learner's ACTUAL first draft, mapped to the rubric criteria.
- Strictly honor every item in the Intent Card's dontDoList.

SCENARIO (${params.scenarioTitle}):
${params.scenario}

QUESTION:
${params.promptQuestion}

LEARNER'S FIRST DRAFT:
${params.firstDraft}

Return a JSON object with EXACTLY these fields:
{
  "probes": [
    "Probing question 1 referencing something specific from the learner's draft.",
    "Probing question 2 referencing a gap against the rubric.",
    "Optional probing question 3 pushing deeper on trade-offs or verification."
  ],
  "coachStyleCue": "1 short phrase describing how these probes reflect the approved coaching style."
}`;

  return { systemInstruction, prompt };
}

export function buildEvaluationPrompt(params: {
  card: IntentCardContent;
  scenarioTitle: string;
  scenario: string;
  promptQuestion: string;
  firstDraft: string;
  probes: string[];
  probeAnswers: string[];
  revision: string;
}) {
  const systemInstruction = buildIntentCardSystemContext(params.card);
  const keys = params.card.rubric.map((r) => r.key);

  const qaPairs = params.probes
    .map(
      (q, idx) =>
        `Probe ${idx + 1}: ${q}\nLearner answer ${idx + 1}: ${params.probeAnswers[idx] ?? "(no answer)"}`
    )
    .join("\n\n");

  const prompt = `Score BOTH the learner's FIRST DRAFT and their REVISED ANSWER strictly against the 4 rubric criteria in the approved Intent Card.

SCORING RULES (CRITICAL):
- Score REASONING MOVES ONLY (e.g., naming hidden assumptions, weighing evidence quality, addressing counterarguments, mapping second-order effects, proposing concrete checks).
- DO NOT score based on essay length, grammar, bullet formatting, confidence, or writing polish.
- A short sharp answer with clear reasoning moves MUST outscore a long vague essay.
- Scores MUST be integers 1, 2, 3, or 4 matching the Intent Card level descriptors.
- Both firstDraftScores and revisedScores MUST contain EXACTLY these 4 criterion keys: ${JSON.stringify(keys)}.
- Cite specific evidence from the learner's text in "reasoningMoveEvidence".
- Phrase "summaryFeedback", "strengths", and "nextFocus" in the coach's approved probingStyle while obeying every item in dontDoList.

SCENARIO (${params.scenarioTitle}):
${params.scenario}

QUESTION:
${params.promptQuestion}

--- FIRST DRAFT ---
${params.firstDraft}

--- PROBES & LEARNER ANSWERS ---
${qaPairs}

--- REVISED ANSWER ---
${params.revision}

Return a JSON object with EXACTLY these fields:
{
  "firstDraftScores": [
    { "criterionKey": "${keys[0]}", "score": 1, "reasoningMoveEvidence": "Brief citation of what the first draft did or missed." }
  ],
  "revisedScores": [
    { "criterionKey": "${keys[0]}", "score": 2, "reasoningMoveEvidence": "Brief citation of what changed or remained missing in the revision." }
  ],
  "summaryFeedback": "2-4 sentences phrased in the coach's approved style, focusing on reasoning growth and the single biggest remaining blind spot.",
  "strengths": ["1-3 specific reasoning moves the learner demonstrated."],
  "nextFocus": "1-2 sentences naming the concrete reasoning move to practice on the next challenge.",
  "styleCheckNote": "1 short phrase confirming how the feedback respected the coach's don't-do list."
}`;

  return { systemInstruction, prompt };
}
