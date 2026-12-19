import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const ProbeAnswersSchema = z.object({
  probeAnswers: z.array(z.string().min(5, "Please answer each probing question.").max(2000)).min(2).max(3),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (user.role !== "LEARNER") {
    return NextResponse.json({ error: "Only learners answer probes." }, { status: 403 });
  }

  const { id } = await context.params;
  const attempt = await prisma.attempt.findUnique({ where: { id } });
  if (!attempt || attempt.learnerId !== user.id) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = ProbeAnswersSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please answer every probing question." },
      { status: 400 }
    );
  }

  const updated = await prisma.attempt.update({
    where: { id },
    data: {
      probeAnswersJson: JSON.stringify(parsed.data.probeAnswers.map((a) => a.trim())),
      status: "REVISE",
    },
  });

  return NextResponse.json({
    attempt: {
      id: updated.id,
      status: updated.status,
      probeAnswers: parsed.data.probeAnswers.map((a) => a.trim()),
    },
  });
}
