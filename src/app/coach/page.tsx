import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FilePlus2,
  SlidersHorizontal,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getCoachDashboardData } from "@/lib/queries";
import { CoachDashboardCharts } from "@/components/CoachDashboardCharts";
import { AiBadge } from "@/components/AiBadge";

export const dynamic = "force-dynamic";

export default async function CoachDashboardPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "COACH") redirect("/learner");

  const data = await getCoachDashboardData(user);
  const { pairing, intentCards, attempts, metrics } = data;

  const approvedCard = intentCards.find((ic) => ic.status === "APPROVED") ?? null;
  const draftCards = intentCards.filter((ic) => ic.status === "DRAFT");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-teal-800">
            Coach Workspace · {user.name}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-zinc-900">
            Coaching {pairing?.learner.name ?? "Learner"} via Intent Cards
          </h1>
          <p className="mt-1 text-sm text-zinc-600">
            Review AI-scored reasoning, override rubric scores to calibrate the AI, and leave notes that feed into the next challenge.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/coach/brief"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
          >
            <FilePlus2 className="h-4 w-4" />
            New Coaching Brief
          </Link>
          {approvedCard && (
            <Link
              href={`/coach/intent/${approvedCard.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e7e5e0] bg-white px-4 py-2 text-sm font-medium text-zinc-800 transition hover:border-teal-600"
            >
              <ClipboardCheck className="h-4 w-4 text-teal-700" />
              Active Intent Card
            </Link>
          )}
        </div>
      </div>

      {/* Pending draft alert */}
      {draftCards.length > 0 && (
        <div className="flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 text-sm text-amber-950">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <strong>{draftCards.length} Intent Card{draftCards.length > 1 ? "s" : ""} awaiting your approval.</strong>{" "}
              Nothing reaches {pairing?.learner.name ?? "the learner"} until you review and approve.
            </div>
          </div>
          <Link
            href={`/coach/intent/${draftCards[0].id}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
          >
            Review & Approve
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="relay-card p-4">
          <div className="text-xs font-medium text-zinc-500">Completed Attempts</div>
          <div className="mt-1.5 text-2xl font-bold text-zinc-900">
            {metrics.totalCompleted}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            {attempts.length - metrics.totalCompleted} in progress
          </div>
        </div>

        <div className="relay-card p-4">
          <div className="text-xs font-medium text-zinc-500">Avg Revision Lift</div>
          <div className="mt-1.5 text-2xl font-bold text-teal-800">
            {metrics.avgRevisionLift >= 0 ? "+" : ""}
            {metrics.avgRevisionLift.toFixed(2)}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            Revised minus first draft (1–4)
          </div>
        </div>

        <div className="relay-card p-4">
          <div className="text-xs font-medium text-zinc-500">First-Draft Trend</div>
          <div className="mt-1.5 text-2xl font-bold text-zinc-900">
            {metrics.totalCompleted >= 2
              ? `${metrics.firstDraftTrendDelta >= 0 ? "+" : ""}${metrics.firstDraftTrendDelta.toFixed(2)}`
              : metrics.totalCompleted === 1
              ? `${metrics.latestFirstDraftAvg.toFixed(2)}`
              : "—"}
          </div>
          <div className="mt-1 text-[11px] text-zinc-500">
            {metrics.totalCompleted >= 2
              ? "Change from R1 to latest"
              : "Baseline first-draft avg"}
          </div>
        </div>

        <div className="relay-card border-amber-200/80 bg-amber-50/40 p-4">
          <div className="flex items-center justify-between text-xs font-medium text-amber-900">
            <span>Coach Override Rate</span>
            <SlidersHorizontal className="h-3.5 w-3.5 text-amber-700" />
          </div>
          <div className="mt-1.5 text-2xl font-bold text-amber-950">
            {metrics.overrideRate.ratePercent.toFixed(0)}%
          </div>
          <div className="mt-1 text-[11px] text-amber-800">
            {metrics.overrideRate.overriddenCount} of {metrics.overrideRate.totalScoredCriteria} revised scores adjusted
          </div>
        </div>
      </div>

      {/* Charts */}
      <CoachDashboardCharts
        attemptSeries={metrics.attemptSeries}
        criterionComparison={metrics.criterionComparison}
      />

      {/* Attempts List */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-900">
            Learner Attempts ({attempts.length})
          </h2>
          <span className="text-xs text-zinc-500">
            Click an attempt to inspect draft, probes, revision, and override scores
          </span>
        </div>

        {attempts.length === 0 ? (
          <div className="relay-card p-8 text-center">
            <p className="text-sm text-zinc-600">
              No attempts submitted yet. Switch role to{" "}
              <strong>{pairing?.learner.name ?? "Learner"}</strong> to complete the first challenge.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {attempts.map((a) => (
              <Link
                key={a.id}
                href={`/coach/attempts/${a.id}`}
                className="relay-card flex flex-col gap-3 p-4 transition hover:border-teal-600 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-700">
                      R{a.roundNumber} · {a.challengeType}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        a.status === "COMPLETED"
                          ? "bg-teal-50 text-teal-800"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {a.status === "COMPLETED" ? "Completed" : `In progress (${a.status})`}
                    </span>
                    {a.aiSource && <AiBadge source={a.aiSource} />}
                  </div>
                  <div className="text-sm font-semibold text-zinc-900">
                    {a.challengeTitle}
                  </div>
                  <div className="text-xs text-zinc-500">
                    {a.overrideCount} override{a.overrideCount === 1 ? "" : "s"} · {a.noteCount} coach note{a.noteCount === 1 ? "" : "s"}
                  </div>
                </div>

                <div className="flex items-center gap-5 sm:text-right">
                  {a.firstDraftAvg !== null && a.revisedAvg !== null && (
                    <div className="flex items-center gap-4 text-xs">
                      <div>
                        <div className="text-zinc-500">Draft</div>
                        <div className="font-semibold text-zinc-900">
                          {a.firstDraftAvg.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-zinc-500">Revised</div>
                        <div className="font-semibold text-teal-800">
                          {a.revisedAvg.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-zinc-500">Lift</div>
                        <div className="rounded-md bg-teal-50 px-2 py-0.5 font-semibold text-teal-900">
                          {(a.revisionLift ?? 0) >= 0 ? "+" : ""}
                          {(a.revisionLift ?? 0).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  )}
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800">
                    Review
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Intent Cards list */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-zinc-900">
          Intent Cards ({intentCards.length})
        </h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {intentCards.map((ic) => (
            <Link
              key={ic.id}
              href={`/coach/intent/${ic.id}`}
              className="relay-card flex flex-col justify-between gap-3 p-4 transition hover:border-teal-600"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-900">
                    {ic.card?.skillLabel ?? ic.brief.skill}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      ic.status === "APPROVED"
                        ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                        : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                    }`}
                  >
                    {ic.status === "APPROVED" ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {ic.status}
                  </span>
                </div>
                <p className="line-clamp-2 text-xs leading-relaxed text-zinc-600">
                  {ic.card?.plainLanguageIntent ?? ic.brief.intentStatement}
                </p>
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-500">
                <span>
                  Style: <strong className="text-zinc-700">{ic.brief.coachingStyle}</strong> ·{" "}
                  {ic.challengeCount} challenge{ic.challengeCount === 1 ? "" : "s"}
                </span>
                <span className="font-semibold text-teal-800">
                  {ic.status === "DRAFT" ? "Edit & approve →" : "View / edit →"}
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
