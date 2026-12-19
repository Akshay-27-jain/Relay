import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDemoPairing, getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/json";
import { AiServiceError, generateChallengeForCard } from "@/lib/ai/service";
import type { IntentCardContent } from "@/lib/schemas";

const CreateChallengeSchema = z.object({
  intentCardId: z.string().min(1).optional(),
  type: z.enum(["BASELINE", "PARALLEL", "FOLLOWUP"]).optional(),
});

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const parsed = CreateChallengeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const pairing = await ensureDemoPairing(user);
  if (!pairing) {
    return NextResponse.json({ error: "No pairing found." }, { status: 404 });
  }

  const intentCard = parsed.data.intentCardId
    ? await prisma.intentCard.findFirst({
        where: {
          id: parsed.data.intentCardId,
          status: "APPROVED",
          brief: { pairingId: pairing.id },
        },
      })
    : await prisma.intentCard.findFirst({
        where: {
          status: "APPROVED",
          brief: { pairingId: pairing.id },
        },
        orderBy: [{ approvedAt: "desc" }, { updatedAt: "desc" }],
      });

  // Strict invariant: NEVER generate a challenge from a DRAFT Intent Card
  if (!intentCard) {
    return NextResponse.json(
      {
        error:
          "No approved Intent Card is available yet. A coach must review and approve an Intent Card before challenges can be generated.",
      },
      { status: 403 }
    );
  }

  const card = safeJsonParse<IntentCardContent | null>(intentCard.cardJson, null);
  if (!card) {
    return NextResponse.json({ error: "Approved Intent Card JSON is corrupted." }, { status: 500 });
  }

  const existingChallenges = await prisma.challenge.findMany({
    where: { intentCardId: intentCard.id },
    orderBy: { roundNumber: "asc" },
  });

  const roundNumber = existingChallenges.length + 1;
  const challengeType =
    parsed.data.type ??
    (existingChallenges.length === 0 ? "BASELINE" : "PARALLEL");

  // Feed coach notes and score overrides from previous attempts into the NEXT challenge!
  const recentAttempts = await prisma.attempt.findMany({
    where: {
      challenge: { intentCardId: intentCard.id },
      status: "COMPLETED",
    },
    include: {
      notes: { orderBy: { createdAt: "desc" }, take: 3 },
      overrides: { orderBy: { createdAt: "desc" }, take: 4 },
    },
    orderBy: { completedAt: "desc" },
    take: 3,
  });

  const recentCoachNotes = recentAttempts.flatMap((a) => a.notes.map((n) => n.content)).slice(0, 5);
  const recentOverrides = recentAttempts
    .flatMap((a) =>
      a.overrides.map((o) => ({
        criterionKey: o.criterionKey,
        previousScore: o.previousScore,
        newScore: o.newScore,
        reason: o.reason,
      }))
    )
    .slice(0, 5);

  try {
    const { data: generated, aiSource } = await generateChallengeForCard({
      card,
      type: challengeType,
      roundNumber,
      previousTitles: existingChallenges.map((c) => c.title),
      recentCoachNotes,
      recentOverrides,
    });

    const challenge = await prisma.challenge.create({
      data: {
        intentCardId: intentCard.id,
        type: challengeType,
        roundNumber,
        title: generated.title,
        scenario: generated.scenario,
        promptQuestion: generated.promptQuestion,
        contextUsedJson: JSON.stringify({
          coachNotesCount: recentCoachNotes.length,
          overridesCount: recentOverrides.length,
          recentCoachNotes,
          difficultyNote: generated.difficultyNote ?? null,
        }),
        aiSource,
      },
    });

    return NextResponse.json({ challenge }, { status: 201 });
  } catch (err) {
    if (err instanceof AiServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code, retryable: err.retryable },
        { status: err.status }
      );
    }
    console.error("Generate challenge error:", err);
    return NextResponse.json(
      { error: "Unable to generate challenge right now.", retryable: true },
      { status: 500 }
    );
  }
}
