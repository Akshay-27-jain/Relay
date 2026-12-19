import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/json";
import { IntentCardContentSchema, type IntentCardContent } from "@/lib/schemas";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });

  const { id } = await context.params;
  const intentCard = await prisma.intentCard.findUnique({
    where: { id },
    include: {
      brief: {
        include: {
          pairing: { include: { coach: true, learner: true } },
        },
      },
      challenges: { orderBy: { roundNumber: "asc" } },
    },
  });

  if (!intentCard) {
    return NextResponse.json({ error: "Intent Card not found." }, { status: 404 });
  }

  // Enforce strict approval gate: Learners can NEVER inspect DRAFT Intent Cards
  if (user.role === "LEARNER" && intentCard.status !== "APPROVED") {
    return NextResponse.json(
      { error: "This Intent Card has not been approved by the coach yet." },
      { status: 403 }
    );
  }

  return NextResponse.json({
    id: intentCard.id,
    status: intentCard.status,
    approvedAt: intentCard.approvedAt?.toISOString() ?? null,
    createdAt: intentCard.createdAt.toISOString(),
    updatedAt: intentCard.updatedAt.toISOString(),
    card: safeJsonParse<IntentCardContent | null>(intentCard.cardJson, null),
    brief: {
      id: intentCard.brief.id,
      skill: intentCard.brief.skill,
      intentStatement: intentCard.brief.intentStatement,
      goodLooksLike: intentCard.brief.goodLooksLike,
      coachingStyle: intentCard.brief.coachingStyle,
      dontDoList: safeJsonParse<string[]>(intentCard.brief.dontDoListJson, []),
    },
    pairing: {
      coachName: intentCard.brief.pairing.coach.name,
      learnerName: intentCard.brief.pairing.learner.name,
    },
    challengeCount: intentCard.challenges.length,
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (user.role !== "COACH") {
    return NextResponse.json(
      { error: "Only coaches can edit Intent Cards." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const existing = await prisma.intentCard.findUnique({
    where: { id },
    include: { brief: { include: { pairing: true } } },
  });
  if (!existing) {
    return NextResponse.json({ error: "Intent Card not found." }, { status: 404 });
  }
  if (existing.brief.pairing.coachId !== user.id) {
    return NextResponse.json({ error: "Not authorized for this Intent Card." }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = IntentCardContentSchema.safeParse(body?.card ?? body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      },
      { status: 400 }
    );
  }

  const updated = await prisma.intentCard.update({
    where: { id },
    data: {
      cardJson: JSON.stringify(parsed.data),
    },
  });

  return NextResponse.json({
    id: updated.id,
    status: updated.status,
    card: parsed.data,
    updatedAt: updated.updatedAt.toISOString(),
  });
}
