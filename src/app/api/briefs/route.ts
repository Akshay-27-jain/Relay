import { NextRequest, NextResponse } from "next/server";
import { ensureDemoPairing, getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AiServiceError, generateIntentCardFromBrief } from "@/lib/ai/service";
import { CreateBriefInputSchema } from "@/lib/schemas";

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  }
  if (user.role !== "COACH") {
    return NextResponse.json(
      { error: "Only coaches can create coaching briefs." },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = CreateBriefInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      },
      { status: 400 }
    );
  }

  const pairing = parsed.data.pairingId
    ? await prisma.pairing.findFirst({
        where: { id: parsed.data.pairingId, coachId: user.id },
      })
    : await ensureDemoPairing(user);

  if (!pairing) {
    return NextResponse.json({ error: "No learner pairing found." }, { status: 404 });
  }

  try {
    const { data: cardContent, aiSource } = await generateIntentCardFromBrief({
      skill: parsed.data.skill,
      intentStatement: parsed.data.intentStatement,
      goodLooksLike: parsed.data.goodLooksLike,
      coachingStyle: parsed.data.coachingStyle,
      dontDoList: parsed.data.dontDoList,
    });

    const brief = await prisma.brief.create({
      data: {
        pairingId: pairing.id,
        skill: parsed.data.skill,
        intentStatement: parsed.data.intentStatement,
        goodLooksLike: parsed.data.goodLooksLike,
        coachingStyle: parsed.data.coachingStyle,
        dontDoListJson: JSON.stringify(parsed.data.dontDoList),
      },
    });

    const intentCard = await prisma.intentCard.create({
      data: {
        briefId: brief.id,
        status: "DRAFT",
        cardJson: JSON.stringify(cardContent),
      },
    });

    return NextResponse.json(
      {
        briefId: brief.id,
        intentCard: {
          id: intentCard.id,
          status: intentCard.status,
          card: cardContent,
          aiSource,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof AiServiceError) {
      return NextResponse.json(
        { error: err.message, code: err.code, retryable: err.retryable },
        { status: err.status }
      );
    }
    console.error("Create brief error:", err);
    return NextResponse.json(
      { error: "Failed to create coaching brief and generate Intent Card.", retryable: true },
      { status: 500 }
    );
  }
}
