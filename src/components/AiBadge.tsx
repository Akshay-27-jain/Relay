import React from "react";
import { Sparkles } from "lucide-react";

export function AiBadge({
  source,
  label,
}: {
  source?: string | null;
  label?: string;
}) {
  const isDemo = source === "demo-fallback";
  const isSeed = source === "seed";
  const text =
    label ??
    (isDemo
      ? "AI-generated · Demo mode"
      : isSeed
      ? "AI-generated · Sample seed"
      : "AI-generated");

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-wide ${
        isDemo
          ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
          : isSeed
          ? "bg-slate-100 text-slate-700 ring-1 ring-slate-200"
          : "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
      }`}
    >
      <Sparkles className="h-3 w-3" />
      {text}
    </span>
  );
}
