"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Lock,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import type { IntentCardContent } from "@/lib/schemas";
import { AiBadge } from "./AiBadge";
import { ErrorRetry } from "./ErrorRetry";

export function IntentCardEditor({
  id,
  initialStatus,
  approvedAt,
  initialCard,
  learnerName,
  challengeCount,
}: {
  id: string;
  initialStatus: string;
  approvedAt: string | null;
  initialCard: IntentCardContent;
  learnerName: string;
  challengeCount: number;
}) {
  const router = useRouter();
  const [card, setCard] = useState<IntentCardContent>(initialCard);
  const [status, setStatus] = useState(initialStatus);
  const [newRule, setNewRule] = useState("");
  const [saving, setSaving] = useState(false);
  const [approving, setApproving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);

  function updateCriterion(
    idx: number,
    patch: Partial<IntentCardContent["rubric"][number]>
  ) {
    setCard((prev) => ({
      ...prev,
      rubric: prev.rubric.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
    }));
  }

  function updateLevel(idx: number, level: "1" | "2" | "3" | "4", value: string) {
    setCard((prev) => ({
      ...prev,
      rubric: prev.rubric.map((c, i) =>
        i === idx ? { ...c, levels: { ...c.levels, [level]: value } } : c
      ),
    }));
  }

  async function saveDraft() {
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/intent-cards/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ card }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not save edits.");
        return;
      }
      setMessage("Changes saved to Intent Card.");
      router.refresh();
    } catch {
      setError("Network error while saving edits.");
    } finally {
      setSaving(false);
    }
  }

  async function approveCard() {
    setError(null);
    setMessage(null);
    setWarning(null);
    setApproving(true);
    try {
      const res = await fetch(`/api/intent-cards/${id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ card, generateBaseline: challengeCount === 0 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not approve Intent Card.");
        return;
      }
      setStatus("APPROVED");
      if (data.challengeWarning) {
        setWarning(data.challengeWarning);
      }
      setMessage(
        challengeCount === 0 && data.challenge
          ? `Intent Card APPROVED and Baseline challenge "${data.challenge.title}" created for ${learnerName}.`
          : `Intent Card APPROVED. All future AI calls will use this exact version.`
      );
      router.refresh();
    } catch {
      setError("Network error while approving Intent Card.");
    } finally {
      setApproving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <Link
            href="/coach"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Coach Dashboard
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
              Intent Card: {card.skillLabel}
            </h1>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                status === "APPROVED"
                  ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                  : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
              }`}
            >
              {status === "APPROVED" ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Lock className="h-3.5 w-3.5" />
              )}
              {status}
            </span>
            <AiBadge label="AI-generated · Editable by Coach" />
          </div>
          <p className="text-sm text-zinc-600">
            {status === "DRAFT"
              ? `Blocked from ${learnerName} until you approve. Edit freely to make sure the AI faithfully preserves your intent.`
              : `Approved${approvedAt ? ` on ${new Date(approvedAt).toLocaleDateString()}` : ""}. Embedded verbatim as fixed system context in every AI probe, score, and feedback call.`}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={saveDraft}
            disabled={saving || approving}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#e7e5e0] bg-white px-4 py-2 text-sm font-medium text-zinc-800 hover:border-zinc-400 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving…" : "Save edits"}
          </button>
          <button
            type="button"
            onClick={approveCard}
            disabled={approving || saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-teal-800 disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {approving
              ? "Approving…"
              : status === "APPROVED"
              ? "Save & Re-approve"
              : "Approve & Release to Learner"}
          </button>
        </div>
      </div>

      {error && <ErrorRetry message={error} onRetry={approveCard} retrying={approving} />}

      {warning && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {warning}
        </div>
      )}

      {message && (
        <div className="flex flex-col gap-2 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-900 sm:flex-row sm:items-center sm:justify-between">
          <span>{message}</span>
          <Link href="/coach" className="text-xs font-semibold underline">
            Return to Dashboard
          </Link>
        </div>
      )}

      {/* Intent & Style */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="relay-card space-y-2 p-5">
          <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Plain-Language Restatement of Intent
          </label>
          <textarea
            rows={4}
            value={card.plainLanguageIntent}
            onChange={(e) =>
              setCard((prev) => ({ ...prev, plainLanguageIntent: e.target.value }))
            }
            className="w-full rounded-lg border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="relay-card space-y-2 p-5">
          <label className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Probing Style Instruction
          </label>
          <textarea
            rows={4}
            value={card.probingStyle}
            onChange={(e) =>
              setCard((prev) => ({ ...prev, probingStyle: e.target.value }))
            }
            className="w-full rounded-lg border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-sm text-zinc-900 focus:border-teal-600 focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Don't Do List */}
      <div className="relay-card space-y-3 p-5">
        <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          Don&rsquo;t-Do Guardrails
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {card.dontDoList.map((rule, idx) => (
            <div
              key={`${idx}-${rule}`}
              className="flex items-center justify-between gap-2 rounded-lg border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-xs text-zinc-800"
            >
              <input
                value={rule}
                onChange={(e) =>
                  setCard((prev) => ({
                    ...prev,
                    dontDoList: prev.dontDoList.map((r, i) =>
                      i === idx ? e.target.value : r
                    ),
                  }))
                }
                className="flex-1 bg-transparent focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  setCard((prev) => ({
                    ...prev,
                    dontDoList: prev.dontDoList.filter((_, i) => i !== idx),
                  }))
                }
                className="text-zinc-400 hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            value={newRule}
            onChange={(e) => setNewRule(e.target.value)}
            placeholder="Add guardrail rule..."
            className="flex-1 rounded-lg border border-[#e7e5e0] bg-white px-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              if (!newRule.trim()) return;
              setCard((prev) => ({
                ...prev,
                dontDoList: [...prev.dontDoList, newRule.trim()],
              }));
              setNewRule("");
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#e7e5e0] bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-stone-50"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>

      {/* 4-criterion rubric */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-zinc-900">
            4-Criterion Reasoning Rubric (1–4 Scale)
          </h2>
          <span className="text-xs text-zinc-500">
            Scores reasoning moves, not writing length or polish
          </span>
        </div>

        <div className="space-y-4">
          {card.rubric.map((criterion, idx) => (
            <div key={criterion.key} className="relay-card space-y-3 p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-zinc-500">
                    Criterion {idx + 1} Name
                  </label>
                  <input
                    value={criterion.name}
                    onChange={(e) => updateCriterion(idx, { name: e.target.value })}
                    className="w-full rounded-lg border border-[#e7e5e0] bg-white px-3 py-1.5 text-sm font-semibold text-zinc-900 focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-zinc-500">
                    What reasoning move it measures
                  </label>
                  <input
                    value={criterion.description}
                    onChange={(e) =>
                      updateCriterion(idx, { description: e.target.value })
                    }
                    className="w-full rounded-lg border border-[#e7e5e0] bg-white px-3 py-1.5 text-sm text-zinc-800 focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {(["1", "2", "3", "4"] as const).map((lvl) => (
                  <div
                    key={lvl}
                    className="rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-3"
                  >
                    <div className="mb-1 text-[11px] font-bold uppercase tracking-wide text-teal-800">
                      Level {lvl} ·{" "}
                      {lvl === "1"
                        ? "Emerging"
                        : lvl === "2"
                        ? "Developing"
                        : lvl === "3"
                        ? "Proficient"
                        : "Strong"}
                    </div>
                    <textarea
                      rows={3}
                      value={criterion.levels[lvl]}
                      onChange={(e) => updateLevel(idx, lvl, e.target.value)}
                      className="w-full resize-none bg-transparent text-xs leading-relaxed text-zinc-700 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Expandable raw JSON inspection */}
      <details className="relay-card p-4">
        <summary className="cursor-pointer text-xs font-semibold text-zinc-600">
          Inspect structured Intent Card JSON (injected into every Gemini call)
        </summary>
        <pre className="mt-3 overflow-x-auto rounded-lg bg-zinc-900 p-4 text-[11px] text-teal-200">
          {JSON.stringify(card, null, 2)}
        </pre>
      </details>
    </div>
  );
}
