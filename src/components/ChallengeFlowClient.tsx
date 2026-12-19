"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  MessageCircleQuestion,
  Send,
  Sparkles,
} from "lucide-react";
import type { AttemptEvaluation, IntentCardContent } from "@/lib/schemas";
import { averageScores, computeRevisionLift } from "@/lib/metrics";
import { AiBadge } from "./AiBadge";
import { ErrorRetry } from "./ErrorRetry";
import { StepIndicator, type LearnerStep } from "./StepIndicator";

interface CoachNoteItem {
  id: string;
  content: string;
  coachName: string;
  createdAt: string;
}

interface OverrideItem {
  id: string;
  criterionKey: string;
  stage: string;
  previousScore: number;
  newScore: number;
  reason: string;
}

export function ChallengeFlowClient({
  challenge,
  card,
  initialAttempt,
}: {
  challenge: {
    id: string;
    type: string;
    roundNumber: number;
    title: string;
    scenario: string;
    promptQuestion: string;
    aiSource: string;
    adaptedFromCoachSignals?: boolean;
  };
  card: IntentCardContent;
  initialAttempt: {
    id: string;
    status: string;
    firstDraft: string;
    probes: string[];
    probeAnswers: string[];
    revision: string;
    aiScores: AttemptEvaluation | null;
    finalScores: AttemptEvaluation | null;
    aiSource: string | null;
    notes: CoachNoteItem[];
    overrides: OverrideItem[];
  } | null;
}) {
  const router = useRouter();
  const [attemptId, setAttemptId] = useState<string | null>(initialAttempt?.id ?? null);
  const [step, setStep] = useState<LearnerStep>(
    (initialAttempt?.status as LearnerStep) ?? "DRAFT"
  );
  const [firstDraft, setFirstDraft] = useState(initialAttempt?.firstDraft ?? "");
  const [probes, setProbes] = useState<string[]>(initialAttempt?.probes ?? []);
  const [probeAnswers, setProbeAnswers] = useState<string[]>(
    initialAttempt?.probeAnswers ?? []
  );
  const [revision, setRevision] = useState(initialAttempt?.revision ?? "");
  const [aiScores, setAiScores] = useState<AttemptEvaluation | null>(
    initialAttempt?.aiScores ?? null
  );
  const [finalScores, setFinalScores] = useState<AttemptEvaluation | null>(
    initialAttempt?.finalScores ?? null
  );
  const [aiSource, setAiSource] = useState<string | null>(
    initialAttempt?.aiSource ?? null
  );
  const [notes] = useState<CoachNoteItem[]>(initialAttempt?.notes ?? []);
  const [overrides] = useState<OverrideItem[]>(initialAttempt?.overrides ?? []);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<"draft" | "probes" | "revise" | null>(null);

  async function submitDraft() {
    setError(null);
    setLastAction("draft");
    if (firstDraft.trim().length < 20) {
      setError("Please write at least 20 characters explaining your initial recommendation and reasoning.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/attempts/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId: challenge.id, firstDraft }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.attemptId) setAttemptId(data.attemptId);
        setError(data.error || "Unable to generate probing questions. Please retry.");
        return;
      }
      setAttemptId(data.attempt.id);
      setProbes(data.attempt.probes);
      setProbeAnswers(data.attempt.probes.map(() => ""));
      setAiSource(data.attempt.aiSource);
      setStep("PROBES");
    } catch {
      setError("Network error while generating Socratic probes. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  async function submitProbes() {
    setError(null);
    setLastAction("probes");
    if (!attemptId) return;
    const filled = probeAnswers.map((a) => a.trim());
    if (filled.length !== probes.length || filled.some((a) => a.length < 5)) {
      setError("Please answer every probing question with at least a short sentence.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/attempts/${attemptId}/probes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ probeAnswers: filled }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to save probe answers. Please retry.");
        return;
      }
      setProbeAnswers(data.attempt.probeAnswers);
      setStep("REVISE");
    } catch {
      setError("Network error while saving probe answers. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  async function submitRevision() {
    setError(null);
    setLastAction("revise");
    if (!attemptId) return;
    if (revision.trim().length < 20) {
      setError("Please write at least 20 characters for your revised answer.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/attempts/${attemptId}/revise`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ revision, probeAnswers }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to score your revised answer. Please retry.");
        return;
      }
      setAiScores(data.attempt.aiScores);
      setFinalScores(data.attempt.finalScores);
      setAiSource(data.attempt.aiSource);
      setStep("COMPLETED");
      router.refresh();
    } catch {
      setError("Network error while scoring your revision. Please retry.");
    } finally {
      setBusy(false);
    }
  }

  function retryLast() {
    if (lastAction === "draft") submitDraft();
    else if (lastAction === "probes") submitProbes();
    else if (lastAction === "revise") submitRevision();
  }

  const effectiveScores = finalScores ?? aiScores;
  const firstAvg = effectiveScores ? averageScores(effectiveScores.firstDraftScores) : 0;
  const revAvg = effectiveScores ? averageScores(effectiveScores.revisedScores) : 0;
  const lift = effectiveScores ? computeRevisionLift(effectiveScores) : 0;

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="space-y-1.5">
        <Link
          href="/learner"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Challenges
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-zinc-700">
            R{challenge.roundNumber} · {challenge.type}
          </span>
          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-medium text-teal-800">
            {card.skillLabel}
          </span>
          <AiBadge source={challenge.aiSource} />
          {challenge.adaptedFromCoachSignals && (
            <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-800 ring-1 ring-indigo-200">
              Adapted from coach feedback
            </span>
          )}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          {challenge.title}
        </h1>
      </div>

      {/* Step indicator */}
      <StepIndicator current={step} />

      {/* Scenario Card — always visible */}
      <div className="relay-card space-y-2.5 p-5">
        <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Workplace Scenario
        </div>
        <p className="text-sm leading-relaxed text-zinc-800">{challenge.scenario}</p>
        <div className="rounded-lg border border-teal-200 bg-teal-50/50 px-3.5 py-2.5 text-sm font-medium text-teal-950">
          {challenge.promptQuestion}
        </div>
      </div>

      {error && <ErrorRetry message={error} onRetry={retryLast} retrying={busy} />}

      {/* STEP 1: DRAFT */}
      {step === "DRAFT" && (
        <div className="relay-card space-y-4 p-5 sm:p-6">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-zinc-900">
              Step 1 · Write your initial answer
            </h2>
            <p className="text-xs text-zinc-500">
              Write naturally without over-polishing. Relay scores your reasoning moves — not essay length or style.
            </p>
          </div>
          <textarea
            rows={7}
            value={firstDraft}
            onChange={(e) => setFirstDraft(e.target.value)}
            placeholder="Share your recommendation and the reasoning behind it..."
            className="w-full rounded-xl border border-[#e7e5e0] bg-white px-4 py-3 text-sm leading-relaxed text-zinc-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
          />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs text-zinc-500">
              Next: AI will ask 2–3 Socratic questions in your coach&rsquo;s style (no answers given).
            </span>
            <button
              type="button"
              onClick={submitDraft}
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {busy ? "Generating Probes…" : "Submit Draft & Get Probes"}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2: PROBES */}
      {step === "PROBES" && (
        <div className="relay-card space-y-5 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-900">
                <MessageCircleQuestion className="h-4 w-4 text-teal-700" />
                Step 2 · Answer these Socratic probes
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Tailored to your draft in your coach&rsquo;s style. No answers or lectures — just push your own thinking deeper.
              </p>
            </div>
            <AiBadge source={aiSource} />
          </div>

          <details className="rounded-lg border border-[#e7e5e0] bg-[#faf9f6] px-3.5 py-2 text-xs text-zinc-600">
            <summary className="cursor-pointer font-medium text-zinc-700">
              View your first draft
            </summary>
            <p className="mt-2 whitespace-pre-wrap leading-relaxed">{firstDraft}</p>
          </details>

          <div className="space-y-4">
            {probes.map((question, idx) => (
              <div key={idx} className="space-y-2 rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-4">
                <label className="block text-sm font-medium text-zinc-900">
                  <span className="mr-1.5 text-xs font-bold uppercase text-teal-800">
                    Q{idx + 1}.
                  </span>
                  {question}
                </label>
                <textarea
                  rows={3}
                  value={probeAnswers[idx] ?? ""}
                  onChange={(e) =>
                    setProbeAnswers((prev) =>
                      prev.map((val, i) => (i === idx ? e.target.value : val))
                    )
                  }
                  placeholder="Think it through here..."
                  className="w-full rounded-lg border border-[#e7e5e0] bg-white px-3 py-2 text-sm text-zinc-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              onClick={submitProbes}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              {busy ? "Saving…" : "Continue to Revise"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: REVISE */}
      {step === "REVISE" && (
        <div className="relay-card space-y-5 p-5 sm:p-6">
          <div>
            <h2 className="text-base font-semibold text-zinc-900">
              Step 3 · Write your revised answer
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Synthesize what shifted from your probe answers into one sharper recommendation and reasoning plan.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <div className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-3.5 text-xs text-zinc-700">
              <div className="mb-1 font-semibold uppercase tracking-wide text-amber-800">
                Your First Draft
              </div>
              <p className="whitespace-pre-wrap leading-relaxed">{firstDraft}</p>
            </div>
            <div className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-3.5 text-xs text-zinc-700">
              <div className="mb-1 font-semibold uppercase tracking-wide text-teal-800">
                Your Probe Reflections
              </div>
              <ul className="space-y-1.5">
                {probeAnswers.map((ans, idx) => (
                  <li key={idx}>
                    <strong>Q{idx + 1}:</strong> {ans}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <textarea
            rows={8}
            value={revision}
            onChange={(e) => setRevision(e.target.value)}
            placeholder="Write your updated recommendation, assumptions, risks, and verification step..."
            className="w-full rounded-xl border border-[#e7e5e0] bg-white px-4 py-3 text-sm leading-relaxed text-zinc-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
          />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <button
              type="button"
              onClick={() => setStep("PROBES")}
              className="text-xs font-medium text-zinc-500 hover:text-zinc-900"
            >
              ← Edit probe answers
            </button>
            <button
              type="button"
              onClick={submitRevision}
              disabled={busy}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              {busy ? "Scoring against rubric…" : "Submit Revision for Feedback"}
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: FEEDBACK */}
      {step === "COMPLETED" && effectiveScores && (
        <div className="space-y-5">
          {/* Summary lift header */}
          <div className="relay-card space-y-4 border-teal-200 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-teal-700" />
                <h2 className="text-base font-semibold text-zinc-900">
                  Step 4 · Rubric Feedback & Revision Lift
                </h2>
              </div>
              <AiBadge source={aiSource} />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-3 text-center">
                <div className="text-[11px] font-medium text-zinc-500">First Draft</div>
                <div className="mt-1 text-2xl font-bold text-zinc-900">
                  {firstAvg.toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-3 text-center">
                <div className="text-[11px] font-medium text-teal-800">Revised</div>
                <div className="mt-1 text-2xl font-bold text-teal-900">
                  {revAvg.toFixed(2)}
                </div>
              </div>
              <div className="rounded-xl border border-teal-200 bg-teal-700 p-3 text-center text-white">
                <div className="text-[11px] font-medium text-teal-100">Revision Lift</div>
                <div className="mt-1 text-2xl font-bold">
                  {lift >= 0 ? "+" : ""}
                  {lift.toFixed(2)}
                </div>
              </div>
            </div>

            <div className="rounded-xl bg-[#faf9f6] p-4 text-sm leading-relaxed text-zinc-800">
              {effectiveScores.summaryFeedback}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#e7e5e0] p-3.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                  Strong Reasoning Moves
                </div>
                <ul className="mt-2 space-y-1 text-xs leading-relaxed text-zinc-700">
                  {effectiveScores.strengths.map((s, idx) => (
                    <li key={idx}>• {s}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl border border-[#e7e5e0] p-3.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-amber-800">
                  Next Round Focus
                </div>
                <p className="mt-2 text-xs leading-relaxed text-zinc-700">
                  {effectiveScores.nextFocus}
                </p>
              </div>
            </div>
          </div>

          {/* Coach Notes if any exist */}
          {notes.length > 0 && (
            <div className="relay-card space-y-2 border-indigo-200 bg-indigo-50/40 p-5">
              <div className="text-xs font-semibold uppercase tracking-wide text-indigo-900">
                Note from Your Coach ({notes[0].coachName})
              </div>
              {notes.map((n) => (
                <p key={n.id} className="text-sm leading-relaxed text-indigo-950">
                  {n.content}
                </p>
              ))}
              <p className="text-[11px] text-indigo-800/80">
                One-way coaching note — this also guides your next AI-generated challenge.
              </p>
            </div>
          )}

          {/* Per-criterion breakdown */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-900">
              Criterion-by-Criterion Breakdown (1–4)
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {card.rubric.map((criterion) => {
                const first = effectiveScores.firstDraftScores.find(
                  (s) => s.criterionKey === criterion.key
                );
                const rev = effectiveScores.revisedScores.find(
                  (s) => s.criterionKey === criterion.key
                );
                const ov = overrides.find(
                  (o) => o.criterionKey === criterion.key && o.stage === "REVISION"
                );
                const delta = (rev?.score ?? 0) - (first?.score ?? 0);

                return (
                  <div key={criterion.key} className="relay-card space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-zinc-900">
                          {criterion.name}
                        </div>
                        <p className="text-[11px] text-zinc-500">{criterion.description}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          delta > 0
                            ? "bg-teal-50 text-teal-800"
                            : "bg-stone-100 text-zinc-700"
                        }`}
                      >
                        {first?.score ?? "-"} → {rev?.score ?? "-"}
                        {delta > 0 ? ` (+${delta})` : ""}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-zinc-700">
                      {rev?.reasoningMoveEvidence}
                    </p>
                    {ov && (
                      <div className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-900">
                        <strong>Coach-calibrated score ({ov.previousScore} → {ov.newScore}):</strong>{" "}
                        {ov.reason}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <Link
              href="/learner"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#e7e5e0] bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:border-teal-600"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Challenges
            </Link>
            <Link
              href="/learner/progress"
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
            >
              <BarChart3 className="h-4 w-4" />
              View Progress Charts
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
