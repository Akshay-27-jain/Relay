"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, ShieldCheck, UserCheck, Users } from "lucide-react";

export function LandingClient({
  currentUser,
  aiModeLabel,
}: {
  currentUser: { name: string; role: string } | null;
  aiModeLabel: "gemini" | "demo" | "unconfigured";
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"COACH" | "LEARNER">("COACH");
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function enterAsDemo(targetRole: "COACH" | "LEARNER") {
    setError(null);
    setLoading(targetRole);
    try {
      const res = await fetch("/api/auth/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: targetRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not enter demo account.");
        return;
      }
      router.push(targetRole === "COACH" ? "/coach" : "/learner");
      router.refresh();
    } catch {
      setError("Network error while switching demo user.");
    } finally {
      setLoading(null);
    }
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading("custom");
    try {
      const res = await fetch("/api/auth/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, role }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to sign in.");
        return;
      }
      router.push(role === "COACH" ? "/coach" : "/learner");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="space-y-8 py-4 sm:py-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800">
            <ShieldCheck className="h-3.5 w-3.5" />
            AI-mediated coaching · Zero direct chat
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-zinc-900 sm:text-5xl sm:leading-[1.1]">
            Sharpen how someone thinks — without ever talking directly.
          </h1>

          <p className="max-w-xl text-base leading-relaxed text-zinc-600">
            In <strong>Relay</strong>, a Coach defines intent and approves a structured{" "}
            <strong>Intent Card</strong>. An AI layer translates that approved card into workplace scenarios, Socratic probes, and rubric-based feedback for the Learner — while tracking whether first-draft thinking genuinely improves.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-3">
            {[
              {
                title: "1. Intent locked",
                body: "Nothing reaches the learner until the coach edits and approves the Intent Card.",
              },
              {
                title: "2. Socratic loop",
                body: "Draft → 2–3 probes in coach style → Revise → AI rubric feedback.",
              },
              {
                title: "3. Calibrated lift",
                body: "Tracks revision lift, first-draft trend, and coach override rate.",
              },
            ].map((item) => (
              <div key={item.title} className="relay-card p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {item.title}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-zinc-600">{item.body}</p>
              </div>
            ))}
          </div>

          {aiModeLabel === "demo" && (
            <p className="text-xs text-amber-800">
              Running with <strong>DEMO_AI_MODE=true</strong> (offline structured fallback because{" "}
              <code className="rounded bg-amber-100 px-1">GEMINI_API_KEY</code> is not set). All AI outputs are clearly labeled.
            </p>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="relay-card p-6 space-y-5">
            <div>
              <h2 className="text-lg font-semibold text-zinc-900">Try the demo in under a minute</h2>
              <p className="mt-1 text-xs text-zinc-500">
                Pre-seeded with one approved Intent Card and one completed Baseline attempt so both dashboards have real data.
              </p>
            </div>

            {currentUser && (
              <button
                type="button"
                onClick={() =>
                  router.push(currentUser.role === "COACH" ? "/coach" : "/learner")
                }
                className="flex w-full items-center justify-between rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-sm font-medium text-teal-900 hover:bg-teal-100"
              >
                <span>
                  Continue as <strong>{currentUser.name}</strong> ({currentUser.role === "COACH" ? "Coach" : "Learner"})
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => enterAsDemo("COACH")}
                disabled={loading !== null}
                className="group flex flex-col items-start gap-1 rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-3.5 text-left transition hover:border-teal-600 hover:bg-teal-50/60 disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-teal-800">
                    <UserCheck className="h-3.5 w-3.5" />
                    Coach
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-teal-700" />
                </div>
                <span className="text-sm font-semibold text-zinc-900">
                  {loading === "COACH" ? "Opening…" : "Asha (Demo)"}
                </span>
                <span className="text-[11px] text-zinc-500">
                  Briefs, Intent Card gate & score overrides
                </span>
              </button>

              <button
                type="button"
                onClick={() => enterAsDemo("LEARNER")}
                disabled={loading !== null}
                className="group flex flex-col items-start gap-1 rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-3.5 text-left transition hover:border-amber-600 hover:bg-amber-50/60 disabled:opacity-50"
              >
                <div className="flex w-full items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-amber-800">
                    <Users className="h-3.5 w-3.5" />
                    Learner
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-zinc-400 transition group-hover:translate-x-0.5 group-hover:text-amber-700" />
                </div>
                <span className="text-sm font-semibold text-zinc-900">
                  {loading === "LEARNER" ? "Opening…" : "Ravi (Demo)"}
                </span>
                <span className="text-[11px] text-zinc-500">
                  Draft → Probes → Revise → Progress
                </span>
              </button>
            </div>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#e7e5e0]" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase tracking-wider">
                <span className="bg-white px-2 text-zinc-400">Or sign in with email</span>
              </div>
            </div>

            <form onSubmit={handleSignIn} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Maya"
                    className="w-full rounded-lg border border-[#e7e5e0] bg-white px-3 py-2 text-sm text-zinc-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-700">Role</label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as "COACH" | "LEARNER")}
                    className="w-full rounded-lg border border-[#e7e5e0] bg-white px-3 py-2 text-sm text-zinc-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                  >
                    <option value="COACH">Coach (User A)</option>
                    <option value="LEARNER">Learner (User B)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">Email</label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="maya@company.com"
                  className="w-full rounded-lg border border-[#e7e5e0] bg-white px-3 py-2 text-sm text-zinc-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/15"
                />
              </div>

              {error && (
                <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading !== null}
                className="w-full rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-zinc-800 disabled:opacity-50"
              >
                {loading === "custom" ? "Signing in…" : "Sign in"}
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Clear architecture summary directly on landing */}
      <div className="relay-card p-5 sm:p-6">
        <div className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
          How Relay preserves Coach intent without direct chat
        </div>
        <div className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-5">
          {[
            { step: "Coach Brief", detail: "Skill, intent, style & don't-do rules" },
            { step: "Intent Card", detail: "AI builds 4-criterion rubric JSON (DRAFT)" },
            { step: "Coach Gate", detail: "Coach edits & APPROVES before release" },
            { step: "AI Layer", detail: "Card injected into every probe & score call" },
            { step: "Calibration", detail: "Overrides & notes shape next challenge" },
          ].map((node, idx) => (
            <div
              key={node.step}
              className="relative flex flex-col gap-1 rounded-xl border border-[#e7e5e0] bg-[#faf9f6] p-3"
            >
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">
                Stage {idx + 1}
              </span>
              <span className="font-semibold text-zinc-900">{node.step}</span>
              <span className="text-zinc-600">{node.detail}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
