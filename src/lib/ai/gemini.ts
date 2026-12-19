import { extractJsonObject } from "../json";

export class AiServiceError extends Error {
  public readonly code:
    | "MISSING_API_KEY"
    | "API_REQUEST_FAILED"
    | "INVALID_JSON"
    | "SCHEMA_VALIDATION_FAILED";
  public readonly status: number;
  public readonly retryable: boolean;

  constructor(
    message: string,
    code:
      | "MISSING_API_KEY"
      | "API_REQUEST_FAILED"
      | "INVALID_JSON"
      | "SCHEMA_VALIDATION_FAILED",
    status = 502,
    retryable = true
  ) {
    super(message);
    this.name = "AiServiceError";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

export function isDemoAiModeEnabled(): boolean {
  return process.env.DEMO_AI_MODE === "true";
}

interface GeminiGenerateOptions<T> {
  systemInstruction: string;
  prompt: string;
  validate: (raw: unknown) => { ok: true; data: T } | { ok: false; error: string };
  maxAttempts?: number;
  temperature?: number;
}

export async function generateStructuredWithGemini<T>(
  options: GeminiGenerateOptions<T>
): Promise<T> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new AiServiceError(
      "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to your environment (or enable DEMO_AI_MODE=true for offline demo mode) and retry.",
      "MISSING_API_KEY",
      503,
      true
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const maxAttempts = options.maxAttempts ?? 3;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  let lastError = "Unknown AI generation failure";
  let retryFeedback = "";

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const userText = retryFeedback
      ? `${options.prompt}\n\nIMPORTANT CORRECTION (attempt ${attempt}): Your previous response failed strict JSON validation with this error:\n${retryFeedback}\nReturn ONLY a single valid JSON object that strictly satisfies every requirement above.`
      : options.prompt;

    let response: Response;
    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: options.systemInstruction }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userText }],
            },
          ],
          generationConfig: {
            temperature: attempt === 1 ? (options.temperature ?? 0.4) : 0.2,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(45000),
      });
    } catch (err) {
      lastError =
        err instanceof Error
          ? `Network error contacting Gemini API: ${err.message}`
          : "Network error contacting Gemini API.";
      if (attempt < maxAttempts) continue;
      throw new AiServiceError(lastError, "API_REQUEST_FAILED", 502, true);
    }

    if (!response.ok) {
      let detail = `HTTP ${response.status}`;
      try {
        const body = await response.json();
        detail = body?.error?.message || detail;
      } catch {
        // ignore parse failure
      }
      lastError = `Gemini API error: ${detail}`;
      // Retry transient 429/5xx once
      if ((response.status === 429 || response.status >= 500) && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
        continue;
      }
      throw new AiServiceError(lastError, "API_REQUEST_FAILED", 502, true);
    }

    let text = "";
    try {
      const payload = await response.json();
      text =
        payload?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text ?? "")
          .join("") ?? "";
    } catch {
      lastError = "Gemini returned an unreadable response envelope.";
      retryFeedback = lastError;
      continue;
    }

    if (!text.trim()) {
      lastError = "Gemini returned an empty response.";
      retryFeedback = lastError;
      continue;
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(extractJsonObject(text));
    } catch (err) {
      lastError =
        err instanceof Error ? `Invalid JSON: ${err.message}` : "Invalid JSON syntax.";
      retryFeedback = lastError;
      continue;
    }

    const validation = options.validate(parsedJson);
    if (validation.ok) {
      return validation.data;
    }

    lastError = `Schema validation failed: ${validation.error}`;
    retryFeedback = validation.error;
  }

  throw new AiServiceError(
    `AI returned invalid structured output after ${maxAttempts} attempts (${lastError}). Please retry.`,
    "SCHEMA_VALIDATION_FAILED",
    502,
    true
  );
}
