/**
 * Free-first model routing policy (BUILD_PLAN §5.2).
 *
 * Ordered chains per task. Never silently falls through to a paid model:
 * every default id is an OpenRouter `:free` model. Operators can override a
 * whole chain with OPENROUTER_EXTRACTION_MODELS / OPENROUTER_CHAT_MODELS.
 */

export type AiTask = "extraction" | "chat" | "title";

/**
 * Default free model chains. Verified against the live OpenRouter free
 * catalog on 2026-12-30; free-tier availability rotates, so the chain is
 * overridable via env and failures advance to the next model.
 */
const DEFAULT_FREE_CHAINS: Record<AiTask, string[]> = {
  extraction: [
    // openrouter/free proved fastest + schema-reliable on the live smoke
    // (2026-12-30); named free models follow as fallbacks.
    "openrouter/free",
    "nvidia/nemotron-3.5-super-vl:free",
    "recursive/flint-v1.1:free",
    "particle-ai/particle-1:free",
  ],
  chat: [
    "nvidia/nemotron-3.5-super-vl:free",
    "recursive/flint-v1.1:free",
    "google/gemma-4-31b-it:free",
    "z-ai/glm-5.3:free",
    "openrouter/free",
  ],
  title: [
    "nvidia/nemotron-3.5-super-vl:free",
    "openrouter/free",
    "recursive/flint-v1.1:free",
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

export function defaultChainFor(task: AiTask): string[] {
  return [...DEFAULT_FREE_CHAINS[task]];
}

export function modelChainFor(task: AiTask): string[] {
  const override =
    task === "extraction"
      ? envChain("OPENROUTER_EXTRACTION_MODELS")
      : task === "chat"
        ? envChain("OPENROUTER_CHAT_MODELS")
        : null;
  return override ?? defaultChainFor(task);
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
      return { temperature: 0.1, timeoutMs: 40_000, maxRetries: 2 };
    case "title":
      return { temperature: 0.3, timeoutMs: 20_000, maxRetries: 1 };
    default:
      return { temperature: 0.4, timeoutMs: 45_000, maxRetries: 2 };
  }
}
