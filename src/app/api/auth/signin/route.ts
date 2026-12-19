import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureDemoPairing, setSessionCookie } from "@/lib/auth";
import { prisma } from "@/lib/db";

const SignInSchema = z.object({
  email: z.string().email(),
  name: z.string().min(1).max(80),
  role: z.enum(["COACH", "LEARNER"]),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = SignInSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please provide a valid name, email, and role." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const name = parsed.data.name.trim();

    const user = await prisma.user.upsert({
      where: { email },
      update: { name, role: parsed.data.role },
      create: { email, name, role: parsed.data.role },
    });

    await ensureDemoPairing(user);
    await setSessionCookie(user.id);

    return NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    console.error("Sign-in error:", err);
    return NextResponse.json({ error: "Unable to sign in." }, { status: 500 });
  }
}
