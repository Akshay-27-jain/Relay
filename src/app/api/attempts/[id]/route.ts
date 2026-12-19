import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/json";
import { applyOverridesToEvaluation } from "@/lib/metrics";
import type { AttemptEvaluation, IntentCardContent } from "@/lib/schemas";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { id } = await context.params;
  const attempt = await prisma.attempt.findUnique({
    where: { id },
    include: {
      learner: { select: { id: true, name: true, email: true } },
      challenge: {
        include: {
          intentCard: true,
        },
      },
      notes: {
        include: { coach: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
      },
      overrides: {
        include: { coach: { select: { id: true, name: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }

  const card = safeJsonParse<IntentCardContent | null>(
    attempt.challenge.intentCard.cardJson,
    null
  );
  const aiScores = safeJsonParse<AttemptEvaluation | null>(attempt.aiScoresJson, null);
  const finalScores = aiScores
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

  return NextResponse.json({
    id: attempt.id,
    status: attempt.status,
    learner: attempt.learner,
    firstDraft: attempt.firstDraft,
    probes: safeJsonParse<string[]>(attempt.probesJson, []),
    probeAnswers: safeJsonParse<string[]>(attempt.probeAnswersJson, []),
    revision: attempt.revision,
    aiScores,
    finalScores,
    aiSource: attempt.aiSource,
    createdAt: attempt.createdAt.toISOString(),
    completedAt: attempt.completedAt?.toISOString() ?? null,
    challenge: {
      id: attempt.challenge.id,
      type: attempt.challenge.type,
      roundNumber: attempt.challenge.roundNumber,
      title: attempt.challenge.title,
      scenario: attempt.challenge.scenario,
      promptQuestion: attempt.challenge.promptQuestion,
    },
    intentCard: {
      id: attempt.challenge.intentCard.id,
      status: attempt.challenge.intentCard.status,
      card,
    },
    notes: attempt.notes.map((n) => ({
      id: n.id,
      content: n.content,
      coachName: n.coach.name,
      createdAt: n.createdAt.toISOString(),
    })),
    overrides: attempt.overrides.map((o) => ({
      id: o.id,
      criterionKey: o.criterionKey,
      stage: o.stage,
      previousScore: o.previousScore,
      newScore: o.newScore,
      reason: o.reason,
      coachName: o.coach.name,
      createdAt: o.createdAt.toISOString(),
    })),
  });
}
