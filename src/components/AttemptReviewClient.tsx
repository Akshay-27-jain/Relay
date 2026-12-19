"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  MessageSquarePlus,
  Send,
  SlidersHorizontal,
} from "lucide-react";
import type { AttemptEvaluation, IntentCardContent } from "@/lib/schemas";
import { AiBadge } from "./AiBadge";
import { ErrorRetry } from "./ErrorRetry";

interface NoteItem {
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
  coachName: string;
  createdAt: string;
}

export function AttemptReviewClient({
  attemptId,
  learnerName,
  status,
  aiSource,
  challenge,
  card,
  firstDraft,
  probes,
  probeAnswers,
  revision,
  aiScores,
  initialFinalScores,
  initialNotes,
  initialOverrides,
}: {
  attemptId: string;
  learnerName: string;
  status: string;
  aiSource: string | null;
  challenge: {
    title: string;
    type: string;
    roundNumber: number;
    scenario: string;
    promptQuestion: string;
  };
  card: IntentCardContent;
  firstDraft: string;
  probes: string[];
  probeAnswers: string[];
  revision: string;
  aiScores: AttemptEvaluation | null;
  initialFinalScores: AttemptEvaluation | null;
  initialNotes: NoteItem[];
  initialOverrides: OverrideItem[];
}) {
  const router = useRouter();
  const [finalScores, setFinalScores] = useState<AttemptEvaluation | null>(
    initialFinalScores
  );
  const [overrides, setOverrides] = useState<OverrideItem[]>(initialOverrides);
  const [notes, setNotes] = useState<NoteItem[]>(initialNotes);

  // Per-criterion override draft state
  const [draftScores, setDraftScores] = useState<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const c of card.rubric) {
      map[c.key] =
        initialFinalScores?.revisedScores.find((s) => s.criterionKey === c.key)
          ?.score ?? 2;
    }
    return map;
  });
  const [draftReasons, setDraftReasons] = useState<Record<string, string>>({});
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [overrideFeedback, setOverrideFeedback] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function saveOverride(criterionKey: string) {
    setError(null);
    setOverrideFeedback(null);
    const reason = (draftReasons[criterionKey] ?? "").trim();
    if (reason.length < 3) {
      setError("Please add a brief reason for your override so calibration stays clear.");
      return;
    }
    setSavingKey(criterionKey);
    try {
      const res = await fetch(`/api/attempts/${attemptId}/override`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          criterionKey,
          stage: "REVISION",
          newScore: draftScores[criterionKey],
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save score override.");
        return;
      }
      setFinalScores(data.finalScores);
      setOverrides(data.overrides);
      setDraftReasons((prev) => ({ ...prev, [criterionKey]: "" }));
      setOverrideFeedback(
        "Score override saved. It now updates dashboards and feeds into the next challenge."
      );
      router.refresh();
    } catch {
      setError("Network error while saving override.");
    } finally {
      setSavingKey(null);
    }
  }

  async function addNote(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (noteInput.trim().length < 3) return;
    setSavingNote(true);
    try {
      const res = await fetch(`/api/attempts/${attemptId}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: noteInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save coach note.");
        return;
      }
      setNotes((prev) => [data.note, ...prev]);
      setNoteInput("");
      router.refresh();
    } catch {
      setError("Network error while saving note.");
    } finally {
      setSavingNote(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <Link
          href="/coach"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Coach Dashboard
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold uppercase text-zinc-700">
            R{challenge.roundNumber} · {challenge.type}
          </span>
          <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-medium text-teal-800">
            {status}
          </span>
          {aiSource && <AiBadge source={aiSource} />}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          {challenge.title}
        </h1>
        <p className="text-sm text-zinc-600">
          Attempt by <strong>{learnerName}</strong> · Your notes and score overrides never open a chat; they appear on feedback and calibrate the next AI-generated challenge.
        </p>
      </div>

      {error && <ErrorRetry message={error} />}
      {overrideFeedback && (
        <div className="rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900">
          {overrideFeedback}
        </div>
      )}

      {/* Scenario box */}
      <div className="relay-card space-y-2 p-5">
        <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Scenario Given to {learnerName}
        </div>
        <p className="text-sm leading-relaxed text-zinc-800">{challenge.scenario}</p>
        <p className="pt-1 text-sm font-medium text-teal-900">{challenge.promptQuestion}</p>
      </div>

      {/* Original vs Revision */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="relay-card space-y-2 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-amber-800">
            Step 1 · Original First Draft
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-800">
            {firstDraft || "Not submitted yet."}
          </p>
        </div>

        <div className="relay-card space-y-2 border-teal-200 p-5">
          <div className="text-xs font-semibold uppercase tracking-wide text-teal-800">
            Step 3 · Revised Answer (After Probes)
          </div>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-zinc-800">
            {revision || "Not submitted yet."}
          </p>
        </div>
      </div>

      {/* Probes & answers */}
      <div className="relay-card space-y-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-zinc-900">
            Step 2 · Socratic Probes & Learner Responses
          </h2>
          {aiSource && <AiBadge source={aiSource} />}
        </div>
        {probes.length === 0 ? (
          <p className="text-xs text-zinc-500">No probes generated yet.</p>
        ) : (
          <div className="space-y-3">
            {probes.map((probe, idx) => (
              <div
                key={idx}
                className="space-y-1.5 rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-3.5"
              >
                <div className="text-xs font-semibold text-teal-900">
                  Probe {idx + 1}: {probe}
                </div>
                <div className="text-xs leading-relaxed text-zinc-700">
                  <span className="font-medium text-zinc-500">{learnerName}: </span>
                  {probeAnswers[idx] || "(no response yet)"}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rubric Scoring & Overrides */}
      {aiScores && finalScores && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-zinc-900">
                <SlidersHorizontal className="h-4 w-4 text-teal-700" />
                Rubric Scores & Coach Overrides
              </h2>
              <p className="text-xs text-zinc-500">
                Compare AI reasoning-move scores against your judgment. Overrides feed the Coach Override Rate calibration metric.
              </p>
            </div>
            {aiSource && <AiBadge source={aiSource} />}
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {card.rubric.map((criterion) => {
              const aiFirst = aiScores.firstDraftScores.find(
                (s) => s.criterionKey === criterion.key
              );
              const aiRev = aiScores.revisedScores.find(
                (s) => s.criterionKey === criterion.key
              );
              const effRev = finalScores.revisedScores.find(
                (s) => s.criterionKey === criterion.key
              );
              const existingOv = overrides.find(
                (o) => o.criterionKey === criterion.key && o.stage === "REVISION"
              );

              return (
                <div key={criterion.key} className="relay-card space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-semibold text-zinc-900">
                        {criterion.name}
                      </div>
                      <p className="text-xs text-zinc-500">{criterion.description}</p>
                    </div>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="rounded bg-stone-100 px-2 py-0.5 text-zinc-700">
                        Draft: <strong>{aiFirst?.score ?? "-"}</strong>
                      </span>
                      <span className="rounded bg-teal-50 px-2 py-0.5 text-teal-900">
                        Rev: <strong>{effRev?.score ?? "-"}</strong>
                        {existingOv && (
                          <span className="ml-1 text-[10px] text-amber-800">
                            (AI {aiRev?.score})
                          </span>
                        )}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-lg bg-[#faf9f6] p-2.5 text-xs text-zinc-700">
                    <span className="font-semibold text-zinc-500">AI evidence: </span>
                    {aiRev?.reasoningMoveEvidence}
                  </div>

                  {existingOv && (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2 text-xs text-amber-950">
                      <strong>Overridden ({existingOv.previousScore} → {existingOv.newScore}):</strong>{" "}
                      {existingOv.reason}
                    </div>
                  )}

                  <div className="flex flex-col gap-2 border-t border-[#e7e5e0] pt-3 sm:flex-row sm:items-center">
                    <select
                      value={draftScores[criterion.key] ?? effRev?.score ?? 2}
                      onChange={(e) =>
                        setDraftScores((prev) => ({
                          ...prev,
                          [criterion.key]: Number(e.target.value),
                        }))
                      }
                      aria-label={`Override score for ${criterion.name}`}
                      className="rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-900"
                    >
                      <option value={1}>Set 1 (Emerging)</option>
                      <option value={2}>Set 2 (Developing)</option>
                      <option value={3}>Set 3 (Proficient)</option>
                      <option value={4}>Set 4 (Strong)</option>
                    </select>
                    <input
                      value={draftReasons[criterion.key] ?? ""}
                      onChange={(e) =>
                        setDraftReasons((prev) => ({
                          ...prev,
                          [criterion.key]: e.target.value,
                        }))
                      }
                      placeholder="Short calibration reason..."
                      className="flex-1 rounded-lg border border-[#e7e5e0] bg-white px-2.5 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => saveOverride(criterion.key)}
                      disabled={savingKey === criterion.key}
                      className="rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                    >
                      {savingKey === criterion.key ? "Saving…" : "Override"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Coach Note */}
      <div className="relay-card space-y-4 p-5">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-900">
            <MessageSquarePlus className="h-4 w-4 text-teal-700" />
            Coach Note (feeds into feedback & next challenge)
          </h2>
          <p className="text-xs text-zinc-500">
            One-way note shown on the learner&rsquo;s Feedback screen and injected into the AI prompt for the next round.
          </p>
        </div>

        <form onSubmit={addNote} className="flex flex-col gap-2 sm:flex-row">
          <input
            value={noteInput}
            onChange={(e) => setNoteInput(e.target.value)}
            placeholder="e.g., Great pivot to a pilot — next time define your rollback metric before choosing."
            className="flex-1 rounded-lg border border-[#e7e5e0] bg-white px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
          />
          <button
            type="submit"
            disabled={savingNote}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" />
            {savingNote ? "Saving…" : "Add Note"}
          </button>
        </form>

        {notes.length > 0 && (
          <div className="space-y-2">
            {notes.map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-teal-200 bg-teal-50/50 px-3.5 py-2.5 text-sm text-zinc-800"
              >
                <div className="text-xs font-semibold text-teal-900">
                  {n.coachName} · {new Date(n.createdAt).toLocaleDateString()}
                </div>
                <p className="mt-0.5 text-sm">{n.content}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
