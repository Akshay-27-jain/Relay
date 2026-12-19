import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/db";

const SwitchSchema = z.object({
  userId: z.string().min(1).optional(),
  role: z.enum(["COACH", "LEARNER"]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = SwitchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid switch payload." }, { status: 400 });
    }

    let target = null;

    if (parsed.data.userId) {
      target = await prisma.user.findUnique({ where: { id: parsed.data.userId } });
    } else {
      const current = await getCurrentUser();
      const targetRole =
        parsed.data.role ?? (current?.role === "COACH" ? "LEARNER" : "COACH");
      const preferredEmail =
        targetRole === "COACH" ? "asha@relay.demo" : "ravi@relay.demo";

      target =
        (await prisma.user.findUnique({ where: { email: preferredEmail } })) ??
        (await prisma.user.findFirst({ where: { role: targetRole } }));
    }

    if (!target) {
      return NextResponse.json(
        { error: "Demo user not found. Run database seed first." },
        { status: 404 }
      );
    }

    await setSessionCookie(target.id);

    return NextResponse.json({
      user: { id: target.id, name: target.name, email: target.email, role: target.role },
    });
  } catch (err) {
    console.error("Switch role error:", err);
    return NextResponse.json({ error: "Unable to switch role." }, { status: 500 });
  }
}
