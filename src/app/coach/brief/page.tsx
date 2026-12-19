"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Plus, Sparkles, Trash2 } from "lucide-react";
import { COACHING_STYLES, SKILL_LIBRARY } from "@/lib/skills";
import { ErrorRetry } from "@/components/ErrorRetry";

export default function NewBriefPage() {
  const router = useRouter();
  const [skill, setSkill] = useState<string>(SKILL_LIBRARY[0].id);
  const [intentStatement, setIntentStatement] = useState(
    "Help the learner surface hidden assumptions and ask what would falsify their recommendation before committing resources."
  );
  const [goodLooksLike, setGoodLooksLike] = useState(
    "They separate confirmed facts from assumptions, rank which unknown carries the largest downside, and propose a fast low-cost check."
  );
  const [coachingStyle, setCoachingStyle] = useState<string>("challenging");
  const [dontDoList, setDontDoList] = useState<string[]>([
    "Never give the final answer or recommendation directly",
    "Do not reward essay length or polished buzzwords",
    "Avoid textbook lectures about critical thinking",
  ]);
  const [newDontDo, setNewDontDo] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addDontDo() {
    const trimmed = newDontDo.trim();
    if (!trimmed) return;
    if (dontDoList.length >= 10) return;
    setDontDoList((prev) => [...prev, trimmed]);
    setNewDontDo("");
  }

  function removeDontDo(idx: number) {
    setDontDoList((prev) => prev.filter((_, i) => i !== idx));
  }

  async function submitBrief() {
    setError(null);
    const cleanedDontDo = dontDoList.map((s) => s.trim()).filter(Boolean);
    if (cleanedDontDo.length === 0) {
      setError("Add at least one 'don't do' boundary so the AI stays aligned with your style.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/briefs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          skill,
          intentStatement,
          goodLooksLike,
          coachingStyle,
          dontDoList: cleanedDontDo,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to generate Intent Card. Please retry.");
        return;
      }
      router.push(`/coach/intent/${data.intentCard.id}`);
      router.refresh();
    } catch {
      setError("Network error while generating Intent Card. Please retry.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="space-y-2">
        <Link
          href="/coach"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Coach Dashboard
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Create a Coaching Brief
        </h1>
        <p className="text-sm text-zinc-600">
          Relay converts your brief into a structured <strong>DRAFT Intent Card</strong> with a 4-criterion rubric. Nothing reaches the learner until you review, edit, and approve it.
        </p>
      </div>

      {error && <ErrorRetry message={error} onRetry={submitBrief} retrying={submitting} />}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitBrief();
        }}
        className="relay-card space-y-6 p-6"
      >
        {/* Skill Library */}
        <div className="space-y-2.5">
          <label className="block text-sm font-semibold text-zinc-900">
            1. Target Thinking Skill
          </label>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {SKILL_LIBRARY.map((item) => {
              const selected = skill === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSkill(item.id)}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    selected
                      ? "border-teal-700 bg-teal-50/70 ring-1 ring-teal-700"
                      : "border-[#e7e5e0] bg-white hover:border-zinc-300"
                  }`}
                >
                  <div className="text-sm font-semibold text-zinc-900">{item.label}</div>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-600">
                    {item.shortDescription}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Intent Statement */}
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-zinc-900">
            2. Intent Statement — What do you want the learner to get better at?
          </label>
          <textarea
            required
            rows={3}
            value={intentStatement}
            onChange={(e) => setIntentStatement(e.target.value)}
            className="w-full rounded-xl border border-[#e7e5e0] bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            placeholder="Describe the thinking habit you want to sharpen..."
          />
        </div>

        {/* Good looks like */}
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-zinc-900">
            3. What &ldquo;good&rdquo; looks like
          </label>
          <textarea
            required
            rows={3}
            value={goodLooksLike}
            onChange={(e) => setGoodLooksLike(e.target.value)}
            className="w-full rounded-xl border border-[#e7e5e0] bg-white px-3.5 py-2.5 text-sm text-zinc-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            placeholder="Describe observable reasoning moves — not writing style or length..."
          />
        </div>

        {/* Style */}
        <div className="space-y-2.5">
          <label className="block text-sm font-semibold text-zinc-900">
            4. Preferred Coaching Style
          </label>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {COACHING_STYLES.map((style) => {
              const selected = coachingStyle === style.id;
              return (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setCoachingStyle(style.id)}
                  className={`rounded-xl border p-3 text-left transition ${
                    selected
                      ? "border-teal-700 bg-teal-50/70 ring-1 ring-teal-700"
                      : "border-[#e7e5e0] bg-white hover:border-zinc-300"
                  }`}
                >
                  <div className="text-sm font-semibold text-zinc-900">{style.label}</div>
                  <p className="mt-0.5 text-xs text-zinc-600">{style.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Don't Do List */}
        <div className="space-y-2.5">
          <label className="block text-sm font-semibold text-zinc-900">
            5. &ldquo;Don&rsquo;t Do&rdquo; List (strict guardrails for the AI)
          </label>
          <div className="space-y-2">
            {dontDoList.map((item, idx) => (
              <div
                key={`${idx}-${item}`}
                className="flex items-center justify-between gap-2 rounded-lg border border-[#e7e5e0] bg-[#faf9f6] px-3 py-2 text-xs text-zinc-800"
              >
                <span>{item}</span>
                <button
                  type="button"
                  onClick={() => removeDontDo(idx)}
                  className="text-zinc-400 hover:text-rose-600"
                  aria-label="Remove rule"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={newDontDo}
              onChange={(e) => setNewDontDo(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addDontDo();
                }
              }}
              placeholder="e.g., Don't ask more than 3 questions at once"
              className="flex-1 rounded-lg border border-[#e7e5e0] bg-white px-3 py-2 text-xs text-zinc-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
            />
            <button
              type="button"
              onClick={addDontDo}
              className="inline-flex items-center gap-1 rounded-lg border border-[#e7e5e0] bg-white px-3 py-2 text-xs font-semibold text-zinc-800 hover:bg-stone-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-[#e7e5e0] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-zinc-500">
            Next: review & edit the AI-generated Intent Card before approving it.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800 disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" />
            {submitting ? "Generating Intent Card…" : "Generate Intent Card (Draft)"}
          </button>
        </div>
      </form>
    </div>
  );
}
