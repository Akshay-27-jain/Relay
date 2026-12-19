"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeftRight, Compass, LogOut, Sparkles } from "lucide-react";

interface NavbarUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export function Navbar({
  user,
  aiModeLabel,
}: {
  user: NavbarUser | null;
  aiModeLabel: "gemini" | "demo" | "unconfigured";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [switching, setSwitching] = useState(false);

  async function handleSwitchRole() {
    setSwitching(true);
    try {
      const targetRole = user?.role === "COACH" ? "LEARNER" : "COACH";
      const res = await fetch("/api/auth/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: targetRole }),
      });
      if (res.ok) {
        router.push(targetRole === "COACH" ? "/coach" : "/learner");
        router.refresh();
      }
    } finally {
      setSwitching(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/signout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const navLinks =
    user?.role === "COACH"
      ? [
          { href: "/coach", label: "Dashboard" },
          { href: "/coach/brief", label: "New Brief" },
        ]
      : user?.role === "LEARNER"
      ? [
          { href: "/learner", label: "Challenges" },
          { href: "/learner/progress", label: "Progress" },
        ]
      : [];

  return (
    <header className="sticky top-0 z-30 border-b border-[#e7e5e0] bg-[#faf9f6]/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link
            href={user ? (user.role === "COACH" ? "/coach" : "/learner") : "/"}
            className="flex items-center gap-2 text-zinc-900"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-white">
              <Compass className="h-4 w-4" />
            </span>
            <span className="text-base font-semibold tracking-tight">Relay</span>
          </Link>

          {navLinks.length > 0 && (
            <nav className="hidden items-center gap-1 sm:flex">
              {navLinks.map((link) => {
                const active =
                  pathname === link.href ||
                  (link.href !== "/coach" &&
                    link.href !== "/learner" &&
                    pathname.startsWith(link.href));
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                      active
                        ? "bg-white text-teal-800 ring-1 ring-[#e7e5e0]"
                        : "text-zinc-600 hover:bg-white/70 hover:text-zinc-900"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2">
          {aiModeLabel === "demo" && (
            <span
              title="Set GEMINI_API_KEY in env to switch to live Gemini API"
              className="hidden items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200 md:inline-flex"
            >
              <Sparkles className="h-3 w-3" />
              Demo AI mode
            </span>
          )}
          {aiModeLabel === "unconfigured" && (
            <span className="hidden items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-800 ring-1 ring-rose-200 md:inline-flex">
              GEMINI_API_KEY unset
            </span>
          )}

          {user && (
            <div className="hidden items-center gap-1.5 rounded-full border border-[#e7e5e0] bg-white px-3 py-1 text-xs md:flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  user.role === "COACH" ? "bg-teal-700" : "bg-amber-600"
                }`}
              />
              <span className="font-semibold text-zinc-900">{user.name}</span>
              <span className="text-zinc-400">·</span>
              <span className="text-zinc-600">
                {user.role === "COACH" ? "Coach" : "Learner"}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleSwitchRole}
            disabled={switching}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700/20 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-900 transition hover:bg-teal-100 disabled:opacity-50"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            {switching
              ? "Switching…"
              : user
              ? `Switch role (${user.role === "COACH" ? "Ravi" : "Asha"})`
              : "Switch role"}
          </button>

          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              title="Sign out"
              className="rounded-lg border border-[#e7e5e0] bg-white p-1.5 text-zinc-500 transition hover:text-zinc-900"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {navLinks.length > 0 && (
        <div className="flex items-center gap-2 border-t border-[#e7e5e0]/70 px-4 py-2 sm:hidden">
          {navLinks.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium ${
                  active
                    ? "bg-white text-teal-800 ring-1 ring-[#e7e5e0]"
                    : "text-zinc-600"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}
