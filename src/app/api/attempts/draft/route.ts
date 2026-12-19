import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/json";
import { AiServiceError, generateProbesForDraft } from "@/lib/ai/service";
import type { IntentCardContent } from "@/lib/schemas";

const DraftSchema = z.object({
  challengeId: z.string().min(1),
  firstDraft: z.string().min(20, "Please write at least 20 characters explaining your thinking.").max(4000),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (user.role !== "LEARNER") {
    return NextResponse.json({ error: "Only learners submit challenge drafts." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = DraftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid draft submission." },
      { status: 400 }
    );
  }

  const challenge = await prisma.challenge.findUnique({
    where: { id: parsed.data.challengeId },
    include: { intentCard: true },
  });
  if (!challenge) {
    return NextResponse.json({ error: "Challenge not found." }, { status: 404 });
  }
  if (challenge.intentCard.status !== "APPROVED") {
    return NextResponse.json(
      { error: "This challenge's Intent Card is not approved." },
      { status: 403 }
    );
  }

  const card = safeJsonParse<IntentCardContent | null>(challenge.intentCard.cardJson, null);
  if (!card) {
    return NextResponse.json({ error: "Approved Intent Card JSON is invalid." }, { status: 500 });
  }

  // Upsert the learner's in-progress attempt so retries preserve their draft cleanly
  let attempt = await prisma.attempt.findFirst({
    where: { challengeId: challenge.id, learnerId: user.id },
  });

  if (attempt?.status === "COMPLETED") {
    return NextResponse.json(
      { error: "This attempt is already completed." },
      { status: 409 }
    );
  }

  if (!attempt) {
    attempt = await prisma.attempt.create({
      data: {
        challengeId: challenge.id,
        learnerId: user.id,
        status: "DRAFT",
        firstDraft: parsed.data.firstDraft.trim(),
      },
    });
  } else {
    attempt = await prisma.attempt.update({
      where: { id: attempt.id },
      data: { firstDraft: parsed.data.firstDraft.trim() },
    });
  }

  try {
    const { data: generated, aiSource } = await generateProbesForDraft({
      card,
      scenarioTitle: challenge.title,
      scenario: challenge.scenario,
      promptQuestion: challenge.promptQuestion,
      firstDraft: parsed.data.firstDraft.trim(),
    });

    const updated = await prisma.attempt.update({
      where: { id: attempt.id },
      data: {
        status: "PROBES",
        probesJson: JSON.stringify(generated.probes),
        probeAnswersJson: JSON.stringify(generated.probes.map(() => "")),
        aiSource,
      },
    });

    return NextResponse.json({
      attempt: {
        id: updated.id,
        status: updated.status,
        firstDraft: updated.firstDraft,
        probes: generated.probes,
        probeAnswers: generated.probes.map(() => ""),
        coachStyleCue: generated.coachStyleCue,
        aiSource,
      },
    });
  } catch (err) {
    if (err instanceof AiServiceError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          retryable: err.retryable,
          attemptId: attempt.id,
        },
        { status: err.status }
      );
    }
    console.error("Probe generation error:", err);
    return NextResponse.json(
      { error: "Failed to generate Socratic probes.", retryable: true, attemptId: attempt.id },
      { status: 500 }
    );
  }
}
