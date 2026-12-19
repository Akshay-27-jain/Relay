"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, BarChart3, CheckCircle2, Sparkles } from "lucide-react";
import { AiBadge } from "./AiBadge";
import { ErrorRetry } from "./ErrorRetry";

export function LearnerHomeClient({
  hasApprovedCard,
  intentCardId,
  existingCount,
  activeChallengeId,
}: {
  hasApprovedCard: boolean;
  intentCardId: string | null;
  existingCount: number;
  activeChallengeId: string | null;
}) {
  const router = useRouter();
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generateNextChallenge(type: "BASELINE" | "PARALLEL" | "FOLLOWUP") {
    if (!intentCardId) return;
    setError(null);
    setGenerating(true);
    try {
      const res = await fetch("/api/challenges", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intentCardId, type }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to generate a new challenge. Please retry.");
        return;
      }
      router.push(`/learner/challenge/${data.challenge.id}`);
      router.refresh();
    } catch {
      setError("Network error while generating challenge. Please retry.");
    } finally {
      setGenerating(false);
    }
  }

  if (!hasApprovedCard) {
    return (
      <div className="relay-card p-6 text-center">
        <p className="text-sm text-zinc-600">
          Your coach hasn&rsquo;t approved an Intent Card yet. Switch role to Coach to create and approve one.
        </p>
      </div>
    );
  }

  const nextType = existingCount === 0 ? "BASELINE" : "PARALLEL";

  return (
    <div className="space-y-3">
      {error && (
        <ErrorRetry
          message={error}
          onRetry={() => generateNextChallenge(nextType)}
          retrying={generating}
        />
      )}

      <div className="flex flex-wrap items-center gap-2.5">
        {activeChallengeId && (
          <Link
            href={`/learner/challenge/${activeChallengeId}`}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800"
          >
            Continue Active Challenge
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}

        <button
          type="button"
          onClick={() => generateNextChallenge(nextType)}
          disabled={generating}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60 ${
            activeChallengeId
              ? "border border-[#e7e5e0] bg-white text-zinc-900 hover:border-teal-600"
              : "bg-teal-700 text-white shadow-sm hover:bg-teal-800"
          }`}
        >
          <Sparkles className="h-4 w-4" />
          {generating
            ? "Generating Challenge…"
            : existingCount === 0
            ? "Start Baseline Challenge"
            : "Start Parallel Challenge (Next Round)"}
        </button>

        <Link
          href="/learner/progress"
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#e7e5e0] bg-white px-4 py-2.5 text-sm font-medium text-zinc-800 hover:border-zinc-400"
        >
          <BarChart3 className="h-4 w-4 text-teal-700" />
          View Progress
        </Link>
      </div>
    </div>
  );
}

export function LearnerChallengeRow({
  challenge,
}: {
  challenge: {
    id: string;
    type: string;
    roundNumber: number;
    title: string;
    aiSource: string;
    contextUsed: Record<string, unknown> | null;
    attempt: {
      status: string;
      firstDraftAvg: number | null;
      revisedAvg: number | null;
      revisionLift: number | null;
      noteCount: number;
    } | null;
  };
}) {
  const completed = challenge.attempt?.status === "COMPLETED";
  const hasCoachSignals =
    Number(challenge.contextUsed?.coachNotesCount ?? 0) > 0 ||
    Number(challenge.contextUsed?.overridesCount ?? 0) > 0;

  return (
    <Link
      href={`/learner/challenge/${challenge.id}`}
      className="relay-card flex flex-col gap-3 p-4 transition hover:border-teal-600 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-700">
            R{challenge.roundNumber} · {challenge.type}
          </span>
          {completed ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800">
              <CheckCircle2 className="h-3 w-3" />
              Completed
            </span>
          ) : (
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
              {challenge.attempt ? `Resume (${challenge.attempt.status})` : "Ready to start"}
            </span>
          )}
          <AiBadge source={challenge.aiSource} />
          {hasCoachSignals && (
            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-800">
              Adapted from coach note
            </span>
          )}
        </div>
        <div className="text-sm font-semibold text-zinc-900">{challenge.title}</div>
        {challenge.attempt && challenge.attempt.noteCount > 0 && (
          <div className="text-xs text-teal-800">
            Includes {challenge.attempt.noteCount} note{challenge.attempt.noteCount === 1 ? "" : "s"} from your coach
          </div>
        )}
      </div>

      <div className="flex items-center gap-4">
        {completed &&
          challenge.attempt &&
          challenge.attempt.firstDraftAvg !== null &&
          challenge.attempt.revisedAvg !== null && (
            <div className="flex items-center gap-3 text-xs">
              <div>
                <div className="text-zinc-500">Draft</div>
                <div className="font-semibold text-zinc-900">
                  {challenge.attempt.firstDraftAvg.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-zinc-500">Revised</div>
                <div className="font-semibold text-teal-800">
                  {challenge.attempt.revisedAvg.toFixed(2)}
                </div>
              </div>
              <div className="rounded-md bg-teal-50 px-2 py-1 font-semibold text-teal-900">
                {(challenge.attempt.revisionLift ?? 0) >= 0 ? "+" : ""}
                {(challenge.attempt.revisionLift ?? 0).toFixed(2)}
              </div>
            </div>
          )}
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800">
          {completed ? "Feedback" : "Open"}
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Link>
  );
}
