import React from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/json";
import { applyOverridesToEvaluation } from "@/lib/metrics";
import type { AttemptEvaluation, IntentCardContent } from "@/lib/schemas";
import { AttemptReviewClient } from "@/components/AttemptReviewClient";

export const dynamic = "force-dynamic";

export default async function CoachAttemptPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "COACH") redirect("/learner");

  const { id } = await params;
  const attempt = await prisma.attempt.findUnique({
    where: { id },
    include: {
      learner: { select: { name: true } },
      challenge: { include: { intentCard: true } },
      notes: { include: { coach: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
      overrides: { include: { coach: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
    },
  });

  if (!attempt) notFound();

  const card = safeJsonParse<IntentCardContent | null>(
    attempt.challenge.intentCard.cardJson,
    null
  );
  if (!card) notFound();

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

  return (
    <AttemptReviewClient
      attemptId={attempt.id}
      learnerName={attempt.learner.name}
      status={attempt.status}
      aiSource={attempt.aiSource}
      challenge={{
        title: attempt.challenge.title,
        type: attempt.challenge.type,
        roundNumber: attempt.challenge.roundNumber,
        scenario: attempt.challenge.scenario,
        promptQuestion: attempt.challenge.promptQuestion,
      }}
      card={card}
      firstDraft={attempt.firstDraft}
      probes={safeJsonParse<string[]>(attempt.probesJson, [])}
      probeAnswers={safeJsonParse<string[]>(attempt.probeAnswersJson, [])}
      revision={attempt.revision}
      aiScores={aiScores}
      initialFinalScores={finalScores}
      initialNotes={attempt.notes.map((n) => ({
        id: n.id,
        content: n.content,
        coachName: n.coach.name,
        createdAt: n.createdAt.toISOString(),
      }))}
      initialOverrides={attempt.overrides.map((o) => ({
        id: o.id,
        criterionKey: o.criterionKey,
        stage: o.stage,
        previousScore: o.previousScore,
        newScore: o.newScore,
        reason: o.reason,
        coachName: o.coach.name,
        createdAt: o.createdAt.toISOString(),
      }))}
    />
  );
}
