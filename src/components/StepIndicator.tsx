import React from "react";
import { Check } from "lucide-react";

export type LearnerStep = "DRAFT" | "PROBES" | "REVISE" | "COMPLETED";

const STEPS: Array<{ id: LearnerStep; label: string; description: string }> = [
  { id: "DRAFT", label: "Draft", description: "Initial reasoning" },
  { id: "PROBES", label: "Probes", description: "Socratic questions" },
  { id: "REVISE", label: "Revise", description: "Sharpen your answer" },
  { id: "COMPLETED", label: "Feedback", description: "Rubric & lift" },
];

export function StepIndicator({ current }: { current: LearnerStep }) {
  const activeIdx = STEPS.findIndex((s) => s.id === current);

  return (
    <nav aria-label="Challenge steps" className="relay-card px-4 py-3 sm:px-6">
      <ol className="flex items-center justify-between gap-2">
        {STEPS.map((step, idx) => {
          const done = idx < activeIdx || (current === "COMPLETED" && idx === activeIdx);
          const active = idx === activeIdx && current !== "COMPLETED";
          return (
            <li key={step.id} className="flex flex-1 items-center gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition ${
                    done
                      ? "bg-teal-700 text-white"
                      : active
                      ? "bg-teal-50 text-teal-800 ring-2 ring-teal-700"
                      : "bg-stone-100 text-stone-500"
                  }`}
                >
                  {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                </span>
                <div className="hidden sm:block">
                  <div
                    className={`text-xs font-semibold ${
                      done || active ? "text-zinc-900" : "text-zinc-400"
                    }`}
                  >
                    {step.label}
                  </div>
                  <div className="text-[11px] text-zinc-500">{step.description}</div>
                </div>
                <div className="sm:hidden">
                  <span
                    className={`text-xs font-semibold ${
                      done || active ? "text-zinc-900" : "text-zinc-400"
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              </div>
              {idx < STEPS.length - 1 && (
                <div
                  className={`mx-1 h-0.5 flex-1 rounded-full ${
                    idx < activeIdx ? "bg-teal-700" : "bg-stone-200"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
