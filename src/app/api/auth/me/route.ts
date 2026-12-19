import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isDemoAiModeEnabled, isGeminiConfigured } from "@/lib/ai/service";

export async function GET() {
  const user = await getCurrentUser();
  const demoUsers = await prisma.user.findMany({
    where: { email: { in: ["asha@relay.demo", "ravi@relay.demo"] } },
    select: { id: true, name: true, email: true, role: true },
    orderBy: { role: "asc" },
  });

  return NextResponse.json({
    user: user
      ? { id: user.id, name: user.name, email: user.email, role: user.role }
      : null,
    demoUsers,
    aiStatus: {
      geminiConfigured: isGeminiConfigured(),
      demoFallbackEnabled: !isGeminiConfigured() && isDemoAiModeEnabled(),
    },
  });
}
