import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { CoachNoteInputSchema } from "@/lib/schemas";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (user.role !== "COACH") {
    return NextResponse.json({ error: "Only coaches can add notes." }, { status: 403 });
  }

  const { id } = await context.params;
  const attempt = await prisma.attempt.findUnique({ where: { id } });
  if (!attempt) {
    return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  }

  const body = await req.json().catch(() => null);
  const parsed = CoachNoteInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Please enter a short note." },
      { status: 400 }
    );
  }

  const note = await prisma.coachNote.create({
    data: {
      attemptId: attempt.id,
      coachId: user.id,
      content: parsed.data.content.trim(),
    },
  });

  return NextResponse.json(
    {
      note: {
        id: note.id,
        content: note.content,
        coachName: user.name,
        createdAt: note.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
