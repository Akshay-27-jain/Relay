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
  const challenge = await prisma.challenge.findUnique({
    where: { id },
    include: {
      intentCard: true,
      attempts: {
        include: {
          notes: { include: { coach: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
          overrides: { include: { coach: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!challenge) {
    return NextResponse.json({ error: "Challenge not found." }, { status: 404 });
  }
  if (challenge.intentCard.status !== "APPROVED" && user.role === "LEARNER") {
    return NextResponse.json(
      { error: "Challenge belongs to an unapproved Intent Card." },
      { status: 403 }
    );
  }

  const card = safeJsonParse<IntentCardContent | null>(challenge.intentCard.cardJson, null);

  // Pick the active learner's attempt if learner, otherwise latest attempt
  const attemptRaw =
    user.role === "LEARNER"
      ? challenge.attempts.find((a) => a.learnerId === user.id) ?? null
      : challenge.attempts[0] ?? null;

  const aiScores = attemptRaw
    ? safeJsonParse<AttemptEvaluation | null>(attemptRaw.aiScoresJson, null)
    : null;
  const finalScores =
    attemptRaw && aiScores
      ? applyOverridesToEvaluation(
          aiScores,
          attemptRaw.overrides.map((o) => ({
            criterionKey: o.criterionKey,
            stage: o.stage,
            previousScore: o.previousScore,
            newScore: o.newScore,
            reason: o.reason,
          }))
        )
      : null;

  return NextResponse.json({
    challenge: {
      id: challenge.id,
      type: challenge.type,
      roundNumber: challenge.roundNumber,
      title: challenge.title,
      scenario: challenge.scenario,
      promptQuestion: challenge.promptQuestion,
      aiSource: challenge.aiSource,
      contextUsed: safeJsonParse<Record<string, unknown> | null>(
        challenge.contextUsedJson,
        null
      ),
      createdAt: challenge.createdAt.toISOString(),
    },
    intentCard: {
      id: challenge.intentCard.id,
      status: challenge.intentCard.status,
      card,
    },
    attempt: attemptRaw
      ? {
          id: attemptRaw.id,
          status: attemptRaw.status,
          firstDraft: attemptRaw.firstDraft,
          probes: safeJsonParse<string[]>(attemptRaw.probesJson, []),
          probeAnswers: safeJsonParse<string[]>(attemptRaw.probeAnswersJson, []),
          revision: attemptRaw.revision,
          aiScores,
          finalScores,
          aiSource: attemptRaw.aiSource,
          createdAt: attemptRaw.createdAt.toISOString(),
          completedAt: attemptRaw.completedAt?.toISOString() ?? null,
          notes: attemptRaw.notes.map((n) => ({
            id: n.id,
            content: n.content,
            coachName: n.coach.name,
            createdAt: n.createdAt.toISOString(),
          })),
          overrides: attemptRaw.overrides.map((o) => ({
            id: o.id,
            criterionKey: o.criterionKey,
            stage: o.stage,
            previousScore: o.previousScore,
            newScore: o.newScore,
            reason: o.reason,
            coachName: o.coach.name,
            createdAt: o.createdAt.toISOString(),
          })),
        }
      : null,
  });
}
