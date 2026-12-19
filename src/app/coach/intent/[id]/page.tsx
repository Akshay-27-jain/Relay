import React from "react";
import { notFound, redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { safeJsonParse } from "@/lib/json";
import type { IntentCardContent } from "@/lib/schemas";
import { IntentCardEditor } from "@/components/IntentCardEditor";

export const dynamic = "force-dynamic";

export default async function IntentCardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "COACH") redirect("/learner");

  const { id } = await params;
  const record = await prisma.intentCard.findUnique({
    where: { id },
    include: {
      brief: { include: { pairing: { include: { learner: true } } } },
      _count: { select: { challenges: true } },
    },
  });

  if (!record) notFound();
  const card = safeJsonParse<IntentCardContent | null>(record.cardJson, null);
  if (!card) notFound();

  return (
    <IntentCardEditor
      id={record.id}
      initialStatus={record.status}
      approvedAt={record.approvedAt?.toISOString() ?? null}
      initialCard={card}
      learnerName={record.brief.pairing.learner.name}
      challengeCount={record._count.challenges}
    />
  );
}
