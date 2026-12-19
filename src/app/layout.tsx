import type { Metadata } from "next";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import { isDemoAiModeEnabled, isGeminiConfigured } from "@/lib/ai/service";
import { Navbar } from "@/components/Navbar";

export const metadata: Metadata = {
  title: "Relay — AI-Mediated Thinking Coaching",
  description:
    "Multi-user coaching platform where a Coach's approved intent shapes AI-mediated Socratic practice for a Learner without a direct chat channel.",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const aiModeLabel = isGeminiConfigured()
    ? "gemini"
    : isDemoAiModeEnabled()
    ? "demo"
    : "unconfigured";

  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#faf9f6] text-zinc-900 antialiased">
        <Navbar
          user={
            user
              ? { id: user.id, name: user.name, email: user.email, role: user.role }
              : null
          }
          aiModeLabel={aiModeLabel}
        />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
        <footer className="border-t border-[#e7e5e0] bg-white/60">
          <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-zinc-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <span>
              <strong>Thinking practice only.</strong> Relay simulates workplace/business reasoning and does not provide medical, therapeutic, legal, or personal-life advice.
            </span>
            <span className="shrink-0 text-zinc-400">
              No direct Coach ↔ Learner channel · Intent Card mediated
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
