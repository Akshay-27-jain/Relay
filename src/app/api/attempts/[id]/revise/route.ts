import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/json";
import { AiServiceError, evaluateLearnerAttempt } from "@/lib/ai/service";
import type { IntentCardContent } from "@/lib/schemas";

const ReviseSchema = z.object({
  revision: z.string().min(20, "Please write at least 20 characters for your revised answer.").max(5000),
  probeAnswers: z.array(z.string()).optional(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (user.role !== "LEARNER") {
    return NextResponse.json({ error: "Only learners submit revisions." }, { status: 403 });
  }

  const { id } = await context.params;
  const attempt = await prisma.attempt.findUnique({
    where: { id },
    include: {
      challenge: {
        include: { intentCard: true },
      },
    },
  });
  if (!attempt || attempt.learnerId !== user.id) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = ReviseSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid revision." },
      { status: 400 }
    );
  }

  const card = safeJsonParse<IntentCardContent | null>(
    attempt.challenge.intentCard.cardJson,
    null
  );
  if (!card) {
    return NextResponse.json({ error: "Approved Intent Card JSON is invalid." }, { status: 500 });
  }

  const probes = safeJsonParse<string[]>(attempt.probesJson, []);
  const probeAnswers =
    parsed.data.probeAnswers ?? safeJsonParse<string[]>(attempt.probeAnswersJson, []);

  // Persist revision text before calling AI so retries never lose work
  await prisma.attempt.update({
    where: { id },
    data: {
      revision: parsed.data.revision.trim(),
      probeAnswersJson: JSON.stringify(probeAnswers),
    },
  });

  try {
    const { data: evaluation, aiSource } = await evaluateLearnerAttempt({
      card,
      scenarioTitle: attempt.challenge.title,
      scenario: attempt.challenge.scenario,
      promptQuestion: attempt.challenge.promptQuestion,
      firstDraft: attempt.firstDraft,
      probes,
      probeAnswers,
      revision: parsed.data.revision.trim(),
    });

    const updated = await prisma.attempt.update({
      where: { id },
      data: {
        status: "COMPLETED",
        aiScoresJson: JSON.stringify(evaluation),
        finalScoresJson: JSON.stringify(evaluation),
        aiSource,
        completedAt: new Date(),
      },
    });

    return NextResponse.json({
      attempt: {
        id: updated.id,
        status: updated.status,
        revision: updated.revision,
        aiScores: evaluation,
        finalScores: evaluation,
        aiSource,
        completedAt: updated.completedAt?.toISOString() ?? null,
      },
    });
  } catch (err) {
    if (err instanceof AiServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code, retryable: err.retryable },
        { status: err.status }
      );
    }
    console.error("Evaluation error:", err);
    return NextResponse.json(
      { error: "Unable to score revision right now. Please retry.", retryable: true },
      { status: 500 }
    );
  }
}
