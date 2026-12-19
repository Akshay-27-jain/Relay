import {
  ChallengeGenerationSchema,
  IntentCardContentSchema,
  ProbesGenerationSchema,
  validateEvaluationAgainstCard,
  type AttemptEvaluation,
  type ChallengeGeneration,
  type IntentCardContent,
  type ProbesGeneration,
} from "../schemas";
import {
  demoEvaluateAttempt,
  demoGenerateChallenge,
  demoGenerateIntentCard,
  demoGenerateProbes,
} from "./demo-fallback";
import {
  AiServiceError,
  generateStructuredWithGemini,
  isDemoAiModeEnabled,
  isGeminiConfigured,
} from "./gemini";
import {
  buildChallengeGenerationPrompt,
  buildEvaluationPrompt,
  buildIntentCardGenerationPrompt,
  buildProbesGenerationPrompt,
} from "./prompts";

export type AiSource = "gemini" | "demo-fallback";

function shouldUseDemoFallback(): boolean {
  return !isGeminiConfigured() && isDemoAiModeEnabled();
}

export async function generateIntentCardFromBrief(brief: {
  skill: string;
  intentStatement: string;
  goodLooksLike: string;
  coachingStyle: string;
  dontDoList: string[];
}): Promise<{ data: IntentCardContent; aiSource: AiSource }> {
  if (shouldUseDemoFallback()) {
    const candidate = demoGenerateIntentCard(brief);
    const parsed = IntentCardContentSchema.parse(candidate);
    return { data: parsed, aiSource: "demo-fallback" };
  }

  const { systemInstruction, prompt } = buildIntentCardGenerationPrompt(brief);
  const data = await generateStructuredWithGemini({
    systemInstruction,
    prompt,
    validate: (raw) => {
      const parsed = IntentCardContentSchema.safeParse(raw);
      if (parsed.success) return { ok: true, data: parsed.data };
      return {
        ok: false,
        error: parsed.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
      };
    },
  });

  return { data, aiSource: "gemini" };
}

export async function generateChallengeForCard(params: {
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
}): Promise<{ data: ChallengeGeneration; aiSource: AiSource }> {
  if (shouldUseDemoFallback()) {
    const candidate = demoGenerateChallenge(params);
    const parsed = ChallengeGenerationSchema.parse(candidate);
    return { data: parsed, aiSource: "demo-fallback" };
  }

  const { systemInstruction, prompt } = buildChallengeGenerationPrompt(params);
  const data = await generateStructuredWithGemini({
    systemInstruction,
    prompt,
    validate: (raw) => {
      const parsed = ChallengeGenerationSchema.safeParse(raw);
      if (parsed.success) return { ok: true, data: parsed.data };
      return {
        ok: false,
        error: parsed.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
      };
    },
    temperature: 0.65,
  });

  return { data, aiSource: "gemini" };
}

export async function generateProbesForDraft(params: {
  card: IntentCardContent;
  scenarioTitle: string;
  scenario: string;
  promptQuestion: string;
  firstDraft: string;
}): Promise<{ data: ProbesGeneration; aiSource: AiSource }> {
  if (shouldUseDemoFallback()) {
    const candidate = demoGenerateProbes({
      card: params.card,
      firstDraft: params.firstDraft,
    });
    const parsed = ProbesGenerationSchema.parse(candidate);
    return { data: parsed, aiSource: "demo-fallback" };
  }

  const { systemInstruction, prompt } = buildProbesGenerationPrompt(params);
  const data = await generateStructuredWithGemini({
    systemInstruction,
    prompt,
    validate: (raw) => {
      const parsed = ProbesGenerationSchema.safeParse(raw);
      if (parsed.success) return { ok: true, data: parsed.data };
      return {
        ok: false,
        error: parsed.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
      };
    },
    temperature: 0.45,
  });

  return { data, aiSource: "gemini" };
}

export async function evaluateLearnerAttempt(params: {
  card: IntentCardContent;
  scenarioTitle: string;
  scenario: string;
  promptQuestion: string;
  firstDraft: string;
  probes: string[];
  probeAnswers: string[];
  revision: string;
}): Promise<{ data: AttemptEvaluation; aiSource: AiSource }> {
  if (shouldUseDemoFallback()) {
    const candidate = demoEvaluateAttempt({
      card: params.card,
      firstDraft: params.firstDraft,
      probeAnswers: params.probeAnswers,
      revision: params.revision,
    });
    const validation = validateEvaluationAgainstCard(candidate, params.card);
    if (!validation.ok) {
      throw new AiServiceError(validation.error, "SCHEMA_VALIDATION_FAILED", 500, false);
    }
    return { data: validation.data, aiSource: "demo-fallback" };
  }

  const { systemInstruction, prompt } = buildEvaluationPrompt(params);
  const data = await generateStructuredWithGemini({
    systemInstruction,
    prompt,
    validate: (raw) => validateEvaluationAgainstCard(raw, params.card),
    temperature: 0.25,
  });

  return { data, aiSource: "gemini" };
}

export { AiServiceError, isGeminiConfigured, isDemoAiModeEnabled };
