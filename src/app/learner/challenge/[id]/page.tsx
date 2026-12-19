import React from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/json";
import { applyOverridesToEvaluation } from "@/lib/metrics";
import type { AttemptEvaluation, IntentCardContent } from "@/lib/schemas";
import { ChallengeFlowClient } from "@/components/ChallengeFlowClient";

export const dynamic = "force-dynamic";

export default async function LearnerChallengePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "LEARNER") redirect("/coach");

  const { id } = await params;
  const challenge = await prisma.challenge.findUnique({
    where: { id },
    include: {
      intentCard: true,
      attempts: {
        where: { learnerId: user.id },
        include: {
          notes: { include: { coach: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
          overrides: { orderBy: { createdAt: "desc" } },
        },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  if (!challenge || challenge.intentCard.status !== "APPROVED") notFound();

  const card = safeJsonParse<IntentCardContent | null>(
    challenge.intentCard.cardJson,
    null
  );
  if (!card) notFound();

  const attemptRaw = challenge.attempts[0] ?? null;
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

  const contextUsed = safeJsonParse<Record<string, unknown> | null>(
    challenge.contextUsedJson,
    null
  );
  const adaptedFromCoachSignals =
    Number(contextUsed?.coachNotesCount ?? 0) > 0 ||
    Number(contextUsed?.overridesCount ?? 0) > 0;

  return (
    <ChallengeFlowClient
      challenge={{
        id: challenge.id,
        type: challenge.type,
        roundNumber: challenge.roundNumber,
        title: challenge.title,
        scenario: challenge.scenario,
        promptQuestion: challenge.promptQuestion,
        aiSource: challenge.aiSource,
        adaptedFromCoachSignals,
      }}
      card={card}
      initialAttempt={
        attemptRaw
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
              })),
            }
          : null
      }
    />
  );
}
