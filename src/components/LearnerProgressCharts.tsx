"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface AttemptPoint {
  label: string;
  shortLabel: string;
  firstDraftAvg: number;
  revisedAvg: number;
  revisionLift: number;
}

interface CriterionPoint {
  criterionKey: string;
  name: string;
  baselineFirst: number;
  baselineRevised: number;
  latestFirst: number;
  latestRevised: number;
  deltaRevised: number;
}

export function LearnerProgressCharts({
  attemptSeries,
  criterionComparison,
}: {
  attemptSeries: AttemptPoint[];
  criterionComparison: CriterionPoint[];
}) {
  if (attemptSeries.length === 0) {
    return (
      <div className="relay-card p-8 text-center text-sm text-zinc-500">
        Complete your first challenge to unlock your baseline vs. latest rubric breakdown, revision lift, and first-draft trend.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relay-card p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-zinc-900">
            Baseline vs. Latest Rubric Scores
          </h3>
          <p className="text-xs text-zinc-500">
            Compare your first Baseline round against your latest round on each reasoning criterion (1–4).
          </p>
        </div>
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={criterionComparison}
              margin={{ top: 8, right: 20, left: 16, bottom: 32 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e0" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10.5, fill: "#52525b" }}
                interval={0}
                angle={-12}
                textAnchor="end"
                height={44}
              />
              <YAxis domain={[0, 4]} ticks={[0, 1, 2, 3, 4]} tick={{ fontSize: 11, fill: "#52525b" }} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  border: "1px solid #e7e5e0",
                  borderRadius: "10px",
                  fontSize: "12px",
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
              <Bar dataKey="baselineRevised" name="Baseline Revised" fill="#94a3b8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="latestRevised" name="Latest Revised" fill="#0f766e" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="relay-card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-zinc-900">
              First-Draft Trend (Unassisted Reasoning)
            </h3>
            <p className="text-xs text-zinc-500">
              Rising first-draft scores show you internalizing the skill before probes arrive.
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={attemptSeries} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#52525b" }} />
                <YAxis domain={[1, 4]} ticks={[1, 2, 3, 4]} tick={{ fontSize: 11, fill: "#52525b" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    border: "1px solid #e7e5e0",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                <Line
                  type="monotone"
                  dataKey="firstDraftAvg"
                  name="First Draft Avg"
                  stroke="#d97706"
                  strokeWidth={2.5}
                  dot={{ r: 4, fill: "#d97706" }}
                />
                <Line
                  type="monotone"
                  dataKey="revisedAvg"
                  name="Revised Avg"
                  stroke="#0f766e"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={{ r: 3, fill: "#0f766e" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="relay-card p-5">
          <div className="mb-4">
            <h3 className="text-sm font-semibold text-zinc-900">
              Revision Lift per Round
            </h3>
            <p className="text-xs text-zinc-500">
              Revised average minus first-draft average after Socratic probing.
            </p>
          </div>
          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={attemptSeries} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e0" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#52525b" }} />
                <YAxis domain={[-1, 3]} tick={{ fontSize: 11, fill: "#52525b" }} />
                <ReferenceLine y={0} stroke="#a1a1aa" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#ffffff",
                    border: "1px solid #e7e5e0",
                    borderRadius: "10px",
                    fontSize: "12px",
                  }}
                />
                <Bar dataKey="revisionLift" name="Revision Lift" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
