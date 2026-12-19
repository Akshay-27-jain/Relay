import { z } from "zod";

export const SkillIdSchema = z.enum([
  "spotting_assumptions",
  "weighing_evidence",
  "considering_counterarguments",
  "second_order_effects",
]);

export const RoleSchema = z.enum(["COACH", "LEARNER"]);

export const RubricLevelDescriptorsSchema = z.object({
  "1": z.string().min(8),
  "2": z.string().min(8),
  "3": z.string().min(8),
  "4": z.string().min(8),
});

export const RubricCriterionSchema = z.object({
  key: z
    .string()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9_]+$/, "Criterion key must be lowercase snake_case"),
  name: z.string().min(3).max(80),
  description: z.string().min(8).max(260),
  levels: RubricLevelDescriptorsSchema,
});

export const IntentCardContentSchema = z.object({
  skill: SkillIdSchema,
  skillLabel: z.string().min(3).max(80),
  plainLanguageIntent: z.string().min(15).max(800),
  probingStyle: z.string().min(5).max(300),
  dontDoList: z.array(z.string().min(3).max(200)).min(1).max(10),
  rubric: z.array(RubricCriterionSchema).length(4),
});

export type RubricCriterion = z.infer<typeof RubricCriterionSchema>;
export type IntentCardContent = z.infer<typeof IntentCardContentSchema>;

export const ChallengeGenerationSchema = z.object({
  title: z.string().min(5).max(120),
  scenario: z.string().min(60).max(2200),
  promptQuestion: z.string().min(15).max(400),
  difficultyNote: z.string().min(5).max(300).optional(),
});

export type ChallengeGeneration = z.infer<typeof ChallengeGenerationSchema>;

export const ProbesGenerationSchema = z.object({
  probes: z.array(z.string().min(15).max(400)).min(2).max(3),
  coachStyleCue: z.string().min(5).max(220),
});

export type ProbesGeneration = z.infer<typeof ProbesGenerationSchema>;

export const CriterionScoreSchema = z.object({
  criterionKey: z.string().min(2).max(50),
  score: z.number().int().min(1).max(4),
  reasoningMoveEvidence: z.string().min(8).max(400),
});

export const AttemptEvaluationSchema = z.object({
  firstDraftScores: z.array(CriterionScoreSchema).length(4),
  revisedScores: z.array(CriterionScoreSchema).length(4),
  summaryFeedback: z.string().min(20).max(1000),
  strengths: z.array(z.string().min(5).max(240)).min(1).max(4),
  nextFocus: z.string().min(10).max(320),
  styleCheckNote: z.string().min(5).max(240).optional(),
});

export type CriterionScore = z.infer<typeof CriterionScoreSchema>;
export type AttemptEvaluation = z.infer<typeof AttemptEvaluationSchema>;

export function validateEvaluationAgainstCard(
  rawJson: unknown,
  card: IntentCardContent
): { ok: true; data: AttemptEvaluation } | { ok: false; error: string } {
  const parsed = AttemptEvaluationSchema.safeParse(rawJson);
  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; "),
    };
  }

  const expectedKeys = new Set(card.rubric.map((r) => r.key));
  const checkKeys = (scores: CriterionScore[], label: string) => {
    const seen = new Set<string>();
    for (const item of scores) {
      if (!expectedKeys.has(item.criterionKey)) {
        return `${label} contains unknown criterionKey "${item.criterionKey}"`;
      }
      if (seen.has(item.criterionKey)) {
        return `${label} contains duplicate criterionKey "${item.criterionKey}"`;
      }
      seen.add(item.criterionKey);
    }
    if (seen.size !== expectedKeys.size) {
      return `${label} must include all 4 rubric criteria`;
    }
    return null;
  };

  const firstErr = checkKeys(parsed.data.firstDraftScores, "firstDraftScores");
  if (firstErr) return { ok: false, error: firstErr };

  const revErr = checkKeys(parsed.data.revisedScores, "revisedScores");
  if (revErr) return { ok: false, error: revErr };

  return { ok: true, data: parsed.data };
}

export const CreateBriefInputSchema = z.object({
  pairingId: z.string().min(1).optional(),
  skill: SkillIdSchema,
  intentStatement: z.string().min(10).max(800),
  goodLooksLike: z.string().min(10).max(800),
  coachingStyle: z.string().min(2).max(80),
  dontDoList: z.array(z.string().min(2).max(200)).min(1).max(10),
});

export const OverrideInputSchema = z.object({
  criterionKey: z.string().min(2).max(50),
  stage: z.enum(["FIRST_DRAFT", "REVISION"]).default("REVISION"),
  newScore: z.number().int().min(1).max(4),
  reason: z.string().min(3).max(400),
});

export const CoachNoteInputSchema = z.object({
  content: z.string().min(3).max(800),
});
