import React from "react";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getLearnerDashboardData } from "@/lib/queries";
import {
  LearnerChallengeRow,
  LearnerHomeClient,
} from "@/components/LearnerHomeClient";

export const dynamic = "force-dynamic";

export default async function LearnerHomePage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "LEARNER") redirect("/coach");

  const data = await getLearnerDashboardData(user);
  const { pairing, approvedCard, challenges, activeAttempt, metrics } = data;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-amber-800">
          Learner Workspace · {user.name}
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Your Thinking Practice
        </h1>
        <p className="text-sm text-zinc-600">
          Coached asynchronously by <strong>{pairing?.coach.name ?? "your coach"}</strong> through Relay&rsquo;s AI layer. Write your draft, wrestle with Socratic probes, revise, and track your lift.
        </p>
      </div>

      {/* Active skill summary */}
      {approvedCard?.card && (
        <div className="relay-card space-y-3 border-teal-200/80 bg-teal-50/30 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-teal-800">
              <ShieldCheck className="h-4 w-4" />
              Active Focus · Approved by {pairing?.coach.name ?? "Coach"}
            </div>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-zinc-700 ring-1 ring-teal-200">
              {approvedCard.card.skillLabel}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-zinc-800">
            {approvedCard.card.plainLanguageIntent}
          </p>
          <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
            {approvedCard.card.rubric.map((c) => (
              <div
                key={c.key}
                className="rounded-lg border border-teal-200/70 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-800"
              >
                {c.name}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick stats */}
      {metrics.totalCompleted > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <div className="relay-card p-4">
            <div className="text-xs text-zinc-500">Rounds Completed</div>
            <div className="mt-1 text-xl font-bold text-zinc-900">
              {metrics.totalCompleted}
            </div>
          </div>
          <div className="relay-card p-4">
            <div className="text-xs text-zinc-500">Avg Revision Lift</div>
            <div className="mt-1 text-xl font-bold text-teal-800">
              {metrics.avgRevisionLift >= 0 ? "+" : ""}
              {metrics.avgRevisionLift.toFixed(2)}
            </div>
          </div>
          <div className="relay-card p-4">
            <div className="text-xs text-zinc-500">Latest First Draft</div>
            <div className="mt-1 text-xl font-bold text-zinc-900">
              {metrics.latestFirstDraftAvg.toFixed(2)} / 4
            </div>
          </div>
        </div>
      )}

      {/* Next action */}
      <LearnerHomeClient
        hasApprovedCard={Boolean(approvedCard?.card)}
        intentCardId={approvedCard?.id ?? null}
        existingCount={challenges.length}
        activeChallengeId={activeAttempt?.id ?? null}
      />

      {/* Challenge history */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-zinc-900">
          Challenges ({challenges.length})
        </h2>
        {challenges.length === 0 ? (
          <div className="relay-card p-6 text-center text-sm text-zinc-500">
            No challenges yet. Click <strong>Start Baseline Challenge</strong> above to begin Round 1.
          </div>
        ) : (
          <div className="space-y-2.5">
            {challenges.map((c) => (
              <LearnerChallengeRow key={c.id} challenge={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
