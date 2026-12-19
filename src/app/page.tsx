import React from "react";
import { getCurrentUser } from "@/lib/auth";
import { isDemoAiModeEnabled, isGeminiConfigured } from "@/lib/ai/service";
import { LandingClient } from "@/components/LandingClient";

export default async function HomePage() {
  const user = await getCurrentUser();
  const aiModeLabel = isGeminiConfigured()
    ? "gemini"
    : isDemoAiModeEnabled()
    ? "demo"
    : "unconfigured";

  return (
    <LandingClient
      currentUser={user ? { name: user.name, role: user.role } : null}
      aiModeLabel={aiModeLabel}
    />
  );
}
