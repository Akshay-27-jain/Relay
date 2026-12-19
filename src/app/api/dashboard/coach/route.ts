import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getCoachDashboardData } from "@/lib/queries";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (user.role !== "COACH") {
    return NextResponse.json({ error: "Coach access required." }, { status: 403 });
  }
  const data = await getCoachDashboardData(user);
  return NextResponse.json(data);
}
