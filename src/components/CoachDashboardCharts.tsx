"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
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
  baselineRevised: number;
  latestRevised: number;
}

export function CoachDashboardCharts({
  attemptSeries,
  criterionComparison,
}: {
  attemptSeries: AttemptPoint[];
  criterionComparison: CriterionPoint[];
}) {
  if (attemptSeries.length === 0) {
    return (
      <div className="relay-card p-6 text-center text-sm text-zinc-500">
        No completed attempts yet. Charts populate automatically once the learner completes a challenge.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <div className="relay-card p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-zinc-900">
            First-Draft vs. Revised Score Trend
          </h3>
          <p className="text-xs text-zinc-500">
            Tracks whether unassisted first drafts are improving across rounds (1–4 scale).
          </p>
        </div>
        <div className="h-64 w-full">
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
                name="First Draft"
                stroke="#d97706"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#d97706" }}
              />
              <Line
                type="monotone"
                dataKey="revisedAvg"
                name="Revised (after probes)"
                stroke="#0f766e"
                strokeWidth={2.5}
                dot={{ r: 4, fill: "#0f766e" }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="relay-card p-5">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-zinc-900">
            Baseline vs. Latest by Criterion
          </h3>
          <p className="text-xs text-zinc-500">
            Effective scores (including coach overrides) across the 4 approved rubric criteria.
          </p>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={criterionComparison}
              margin={{ top: 8, right: 20, left: 16, bottom: 32 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e0" />
              <XAxis
                dataKey="name"
                tick={{ fontSize: 10, fill: "#52525b" }}
                interval={0}
                angle={-14}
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
              <Bar
                dataKey="baselineRevised"
                name="Baseline"
                fill="#94a3b8"
                radius={[6, 6, 0, 0]}
              />
              <Bar
                dataKey="latestRevised"
                name="Latest"
                fill="#0f766e"
                radius={[6, 6, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
