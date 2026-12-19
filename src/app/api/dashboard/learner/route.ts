import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getLearnerDashboardData } from "@/lib/queries";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (user.role !== "LEARNER") {
    return NextResponse.json({ error: "Learner access required." }, { status: 403 });
  }
  const data = await getLearnerDashboardData(user);
  return NextResponse.json(data);
}
