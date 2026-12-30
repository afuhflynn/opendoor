/**
 * Free-first model routing policy (BUILD_PLAN §5.2).
 *
 * Ordered chains per task. Never silently falls through to a paid model:
 * every id here must be an OpenRouter `:free` model unless AI_ALLOW_PAID=true
 * and an explicit paid id is configured via env.
 */

export type AiTask = "extraction" | "chat" | "title";

/**
 * Default free model chains. OpenRouter free model availability rotates;
 * operators can override the whole chain with OPENROUTER_EXTRACTION_MODELS /
 * OPENROUTER_CHAT_MODELS (comma-separated, tried in order).
 */
const DEFAULT_FREE_CHAINS: Record<AiTask, string[]> = {
  extraction: [
    "google/gemini-2.0-flash-exp:free",
    "meta-llama/llama-3.3-70b-instruct:free",
    "deepseek/deepseek-chat-v3-0324:free",
    "mistralai/mistral-small-3.1-24b-instruct:free",
  ],
  chat: [
    "meta-llama/llama-3.3-70b-instruct:free",
    "google/gemini-2.0-flash-exp:free",
    "deepseek/deepseek-chat-v3-0324:free",
  ],
  title: [
    "google/gemini-2.0-flash-exp:free",
    "meta-llama/llama-3.3-70b-instruct:free",
  ],
};

function envChain(name: string): string[] | null {
  const raw = process.env[name];
  if (!raw) return null;
  const ids = raw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  return ids.length > 0 ? ids : null;
}

export function modelChainFor(task: AiTask): string[] {
  const override =
    task === "extraction"
      ? envChain("OPENROUTER_EXTRACTION_MODELS")
      : task === "chat"
        ? envChain("OPENROUTER_CHAT_MODELS")
        : null;
  return override ?? DEFAULT_FREE_CHAINS[task];
}

export function paidEscalationAllowed(): boolean {
  return process.env.AI_ALLOW_PAID === "true";
}

/** Per-task generation settings (BUILD_PLAN §5.2). */
export function settingsFor(task: AiTask): {
  temperature: number;
  timeoutMs: number;
  maxRetries: number;
} {
  switch (task) {
    case "extraction":
      return { temperature: 0.1, timeoutMs: 45_000, maxRetries: 2 };
    case "title":
      return { temperature: 0.3, timeoutMs: 15_000, maxRetries: 1 };
    default:
      return { temperature: 0.5, timeoutMs: 30_000, maxRetries: 2 };
  }
}
