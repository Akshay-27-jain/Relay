import crypto from "crypto";
import { cookies } from "next/headers";
import { prisma } from "./db";

export const SESSION_COOKIE_NAME = "relay_session";

function getSecret(): string {
  return process.env.SESSION_SECRET || "relay-local-dev-secret-change-in-production";
}

function sign(payload: string): string {
  return crypto.createHmac("sha256", getSecret()).update(payload).digest("base64url");
}

export function encodeSessionToken(userId: string): string {
  const payload = Buffer.from(JSON.stringify({ userId }), "utf8").toString("base64url");
  const sig = sign(payload);
  return `${payload}.${sig}`;
}

export function decodeSessionToken(token: string | undefined): { userId: string } | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = sign(payload);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof parsed?.userId === "string" && parsed.userId.length > 0) {
      return { userId: parsed.userId };
    }
    return null;
  } catch {
    return null;
  }
}

export async function getCurrentUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const decoded = decodeSessionToken(token);
  if (!decoded) return null;

  const user = await prisma.user.findUnique({
    where: { id: decoded.userId },
  });
  return user;
}

export async function setSessionCookie(userId: string) {
  const cookieStore = await cookies();
  const isHttps =
    process.env.VERCEL === "1" ||
    process.env.FORCE_SECURE_COOKIE === "true" ||
    process.env.NEXT_PUBLIC_APP_URL?.startsWith("https://");
  cookieStore.set(SESSION_COOKIE_NAME, encodeSessionToken(userId), {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(isHttps),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getDefaultPairingForUser(userId: string, role: string) {
  if (role === "COACH") {
    return prisma.pairing.findFirst({
      where: { coachId: userId },
      include: { coach: true, learner: true },
      orderBy: { createdAt: "asc" },
    });
  }
  return prisma.pairing.findFirst({
    where: { learnerId: userId },
    include: { coach: true, learner: true },
    orderBy: { createdAt: "asc" },
  });
}

export async function ensureDemoPairing(user: { id: string; role: string }) {
  const existing = await getDefaultPairingForUser(user.id, user.role);
  if (existing) return existing;

  // Pair newly signed-in users with the seeded counterpart for smooth reviewer experience
  const counterpartRole = user.role === "COACH" ? "LEARNER" : "COACH";
  const counterpart = await prisma.user.findFirst({
    where: { role: counterpartRole },
    orderBy: { createdAt: "asc" },
  });
  if (!counterpart) return null;

  const coachId = user.role === "COACH" ? user.id : counterpart.id;
  const learnerId = user.role === "LEARNER" ? user.id : counterpart.id;

  return prisma.pairing.upsert({
    where: { coachId_learnerId: { coachId, learnerId } },
    create: { coachId, learnerId },
    update: {},
    include: { coach: true, learner: true },
  });
}
