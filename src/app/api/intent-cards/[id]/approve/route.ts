import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/json";
import { AiServiceError, generateChallengeForCard } from "@/lib/ai/service";
import { IntentCardContentSchema, type IntentCardContent } from "@/lib/schemas";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (user.role !== "COACH") {
    return NextResponse.json(
      { error: "Only coaches can approve Intent Cards." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const existing = await prisma.intentCard.findUnique({
    where: { id },
    include: {
      brief: { include: { pairing: true } },
      challenges: true,
    },
  });
  if (!existing) {
    return NextResponse.json({ error: "Intent Card not found." }, { status: 404 });
  }
  if (existing.brief.pairing.coachId !== user.id) {
    return NextResponse.json({ error: "Not authorized for this Intent Card." }, { status: 403 });
  }

  // Optionally allow saving final inline edits during approval
  const body = await req.json().catch(() => ({}));
  let cardData = safeJsonParse<IntentCardContent | null>(existing.cardJson, null);
  if (body?.card) {
    const parsed = IntentCardContentSchema.safeParse(body.card);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
        },
        { status: 400 }
      );
    }
    cardData = parsed.data;
  }

  if (!cardData) {
    return NextResponse.json({ error: "Intent Card content is invalid." }, { status: 400 });
  }

  // Approve Intent Card first so nothing reaches the learner before explicit approval
  const approved = await prisma.intentCard.update({
    where: { id },
    data: {
      status: "APPROVED",
      approvedAt: new Date(),
      cardJson: JSON.stringify(cardData),
    },
  });

  // Optionally generate the initial Baseline challenge immediately if none exists
  let createdChallenge = null;
  let challengeWarning: string | null = null;
  if (existing.challenges.length === 0 && body?.generateBaseline !== false) {
    try {
      const { data: generated, aiSource } = await generateChallengeForCard({
        card: cardData,
        type: "BASELINE",
        roundNumber: 1,
        previousTitles: [],
        recentCoachNotes: [],
        recentOverrides: [],
      });

      createdChallenge = await prisma.challenge.create({
        data: {
          intentCardId: approved.id,
          type: "BASELINE",
          roundNumber: 1,
          title: generated.title,
          scenario: generated.scenario,
          promptQuestion: generated.promptQuestion,
          contextUsedJson: JSON.stringify({
            note: "Initial baseline challenge generated upon Intent Card approval.",
            difficultyNote: generated.difficultyNote ?? null,
          }),
          aiSource,
        },
      });
    } catch (err) {
      challengeWarning =
        err instanceof AiServiceError
          ? err.message
          : "Intent Card was approved, but baseline challenge generation failed. The learner can retry from their dashboard.";
    }
  }

  return NextResponse.json({
    id: approved.id,
    status: approved.status,
    approvedAt: approved.approvedAt?.toISOString() ?? null,
    challenge: createdChallenge,
    challengeWarning,
  });
}
