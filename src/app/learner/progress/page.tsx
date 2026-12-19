import React from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getLearnerDashboardData } from "@/lib/queries";
import { LearnerProgressCharts } from "@/components/LearnerProgressCharts";

export const dynamic = "force-dynamic";

export default async function LearnerProgressPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  if (user.role !== "LEARNER") redirect("/coach");

  const data = await getLearnerDashboardData(user);
  const { metrics, approvedCard } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <Link
            href="/learner"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Challenges
          </Link>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Thinking Progress
          </h1>
          <p className="text-sm text-zinc-600">
            Baseline vs. latest rubric scores on{" "}
            <strong>{approvedCard?.card?.skillLabel ?? "your active skill"}</strong>, revision lift, and first-draft trend.
          </p>
        </div>

        <Link
          href="/learner"
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Practice Next Round
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="relay-card p-4">
          <div className="text-xs text-zinc-500">Completed Rounds</div>
          <div className="mt-1 text-2xl font-bold text-zinc-900">
            {metrics.totalCompleted}
          </div>
        </div>
        <div className="relay-card p-4">
          <div className="text-xs text-zinc-500">Avg Revision Lift</div>
          <div className="mt-1 text-2xl font-bold text-teal-800">
            {metrics.avgRevisionLift >= 0 ? "+" : ""}
            {metrics.avgRevisionLift.toFixed(2)}
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-500">Revised − First Draft</div>
        </div>
        <div className="relay-card p-4">
          <div className="text-xs text-zinc-500">Latest First Draft</div>
          <div className="mt-1 text-2xl font-bold text-zinc-900">
            {metrics.totalCompleted > 0 ? metrics.latestFirstDraftAvg.toFixed(2) : "—"}
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-500">Before any probes</div>
        </div>
        <div className="relay-card p-4">
          <div className="text-xs text-zinc-500">First-Draft Trend</div>
          <div className="mt-1 text-2xl font-bold text-zinc-900">
            {metrics.totalCompleted >= 2
              ? `${metrics.firstDraftTrendDelta >= 0 ? "+" : ""}${metrics.firstDraftTrendDelta.toFixed(2)}`
              : "—"}
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-500">
            {metrics.totalCompleted >= 2 ? "R1 to latest round" : "Complete R2 to unlock"}
          </div>
        </div>
      </div>

      {/* Charts */}
      <LearnerProgressCharts
        attemptSeries={metrics.attemptSeries}
        criterionComparison={metrics.criterionComparison}
      />

      {/* Criterion comparison table */}
      {metrics.criterionComparison.length > 0 && metrics.totalCompleted > 0 && (
        <div className="relay-card overflow-x-auto p-5">
          <h3 className="mb-3 text-sm font-semibold text-zinc-900">
            Per-Criterion Rubric Breakdown
          </h3>
          <table className="w-full min-w-[520px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#e7e5e0] text-zinc-500">
                <th className="py-2 pr-4 font-semibold">Criterion</th>
                <th className="py-2 px-3 font-semibold">Baseline Draft</th>
                <th className="py-2 px-3 font-semibold">Baseline Revised</th>
                <th className="py-2 px-3 font-semibold">Latest Draft</th>
                <th className="py-2 px-3 font-semibold">Latest Revised</th>
                <th className="py-2 pl-3 font-semibold">Change (Revised)</th>
              </tr>
            </thead>
            <tbody>
              {metrics.criterionComparison.map((row) => (
                <tr key={row.criterionKey} className="border-b border-[#e7e5e0]/60 last:border-0">
                  <td className="py-2.5 pr-4 font-medium text-zinc-900">{row.name}</td>
                  <td className="py-2.5 px-3 text-zinc-600">{row.baselineFirst}</td>
                  <td className="py-2.5 px-3 text-zinc-700">{row.baselineRevised}</td>
                  <td className="py-2.5 px-3 text-zinc-600">{row.latestFirst}</td>
                  <td className="py-2.5 px-3 font-semibold text-teal-800">{row.latestRevised}</td>
                  <td className="py-2.5 pl-3">
                    <span
                      className={`rounded-full px-2 py-0.5 font-semibold ${
                        row.deltaRevised > 0
                          ? "bg-teal-50 text-teal-800"
                          : row.deltaRevised < 0
                          ? "bg-rose-50 text-rose-800"
                          : "bg-stone-100 text-zinc-600"
                      }`}
                    >
                      {row.deltaRevised > 0 ? "+" : ""}
                      {row.deltaRevised}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
