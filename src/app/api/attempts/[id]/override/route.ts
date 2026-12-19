import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/json";
import { applyOverridesToEvaluation } from "@/lib/metrics";
import { OverrideInputSchema, type AttemptEvaluation } from "@/lib/schemas";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (user.role !== "COACH") {
    return NextResponse.json(
      { error: "Only coaches can override AI rubric scores." },
      { status: 403 }
    );
  }

  const { id } = await context.params;
  const attempt = await prisma.attempt.findUnique({
    where: { id },
    include: { overrides: true },
  });
  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }

  const aiScores = safeJsonParse<AttemptEvaluation | null>(attempt.aiScoresJson, null);
  if (!aiScores) {
    return NextResponse.json(
      { error: "Attempt has not been scored yet." },
      { status: 400 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = OverrideInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "),
      },
      { status: 400 }
    );
  }

  const list =
    parsed.data.stage === "FIRST_DRAFT"
      ? aiScores.firstDraftScores
      : aiScores.revisedScores;
  const originalEntry = list.find((s) => s.criterionKey === parsed.data.criterionKey);
  if (!originalEntry) {
    return NextResponse.json(
      { error: "Unknown criterion key for this attempt." },
      { status: 400 }
    );
  }

  // Replace existing override for the same (attemptId, stage, criterionKey) cleanly
  await prisma.override.deleteMany({
    where: {
      attemptId: attempt.id,
      stage: parsed.data.stage,
      criterionKey: parsed.data.criterionKey,
    },
  });

  const override = await prisma.override.create({
    data: {
      attemptId: attempt.id,
      coachId: user.id,
      criterionKey: parsed.data.criterionKey,
      stage: parsed.data.stage,
      previousScore: originalEntry.score,
      newScore: parsed.data.newScore,
      reason: parsed.data.reason.trim(),
    },
  });

  const allOverrides = await prisma.override.findMany({
    where: { attemptId: attempt.id },
    include: { coach: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  const finalScores = applyOverridesToEvaluation(
    aiScores,
    allOverrides.map((o) => ({
      criterionKey: o.criterionKey,
      stage: o.stage,
      previousScore: o.previousScore,
      newScore: o.newScore,
      reason: o.reason,
    }))
  );

  await prisma.attempt.update({
    where: { id: attempt.id },
    data: {
      finalScoresJson: JSON.stringify(finalScores),
    },
  });

  return NextResponse.json({
    override: {
      id: override.id,
      criterionKey: override.criterionKey,
      stage: override.stage,
      previousScore: override.previousScore,
      newScore: override.newScore,
      reason: override.reason,
      coachName: user.name,
      createdAt: override.createdAt.toISOString(),
    },
    finalScores,
    overrides: allOverrides.map((o) => ({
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
