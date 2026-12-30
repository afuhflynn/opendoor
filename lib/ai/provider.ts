import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { generateObject, type LanguageModel } from "ai";
import type { z } from "zod";
import {
  type AiTask,
  modelChainFor,
  paidEscalationAllowed,
  settingsFor,
} from "./models";

/**
 * OpenRouter provider + free-first fallback chain (BUILD_PLAN §5.2).
 *
 * The provider is created lazily so builds and unit tests never require the
 * key. The fallback chain only contains free models; paid escalation is
 * explicitly opt-in via AI_ALLOW_PAID and is never used by extraction.
 */

export class AiProviderError extends Error {
  readonly code: "not_configured" | "all_models_failed" | "invalid_output";
  constructor(
    code: "not_configured" | "all_models_failed" | "invalid_output",
    message: string,
  ) {
    super(message);
    this.name = "AiProviderError";
    this.code = code;
  }
}

export function isAiConfigured(): boolean {
  return Boolean(process.env.OPENROUTER_API_KEY);
}

let provider: ReturnType<typeof createOpenRouter> | null = null;

export function getOpenRouterProvider() {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new AiProviderError(
      "not_configured",
      "OPENROUTER_API_KEY is not set.",
    );
  }
  if (!provider) {
    provider = createOpenRouter({
      apiKey,
      appName: "OpenDoor",
      appUrl: process.env.SITE_URL ?? "http://localhost:3000",
    });
  }
  return provider;
}

export type StructuredResult<T> = {
  object: T;
  model: string;
  attempts: number;
};

/**
 * Generate a validated object, trying each free model in order. Schema
 * validation failures and request failures both advance the chain.
 */
export async function generateStructuredWithFallback<T>(options: {
  task: AiTask;
  schema: z.ZodType<T>;
  system: string;
  prompt: string;
}): Promise<StructuredResult<T>> {
  const router = getOpenRouterProvider();
  const chain = modelChainFor(options.task);
  const settings = settingsFor(options.task);

  let lastError: unknown = null;
  let attempts = 0;

  for (const modelId of chain) {
    attempts += 1;
    try {
      const model = router.chat(modelId);
      const result = await generateObject({
        model,
        schema: options.schema,
        system: options.system,
        prompt: options.prompt,
        temperature: settings.temperature,
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(settings.timeoutMs),
      });
      return { object: result.object, model: modelId, attempts };
    } catch (error) {
      lastError = error;
      console.warn("[ai] model attempt failed", {
        task: options.task,
        model: modelId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  const reason =
    lastError instanceof Error ? lastError.message : "unknown error";
  throw new AiProviderError(
    "all_models_failed",
    `All ${chain.length} free models failed for ${options.task}: ${reason}`,
  );
}

export type ChatModelCandidate = {
  id: string;
  provider: string;
  model: LanguageModel;
};

/** Chat models in fallback order: at most an initial attempt and two retries. */
export function getChatModels(task: "chat" | "title" = "chat") {
  const chain = modelChainFor(task).filter(
    (id) =>
      paidEscalationAllowed() ||
      id.endsWith(":free") ||
      id === "openrouter/free",
  );
  if (isAiConfigured()) {
    const router = getOpenRouterProvider();
    return chain.slice(0, task === "title" ? 1 : 3).map(
      (id): ChatModelCandidate => ({
        id,
        provider: "openrouter",
        model: router.chat(id),
      }),
    );
  }
  return [];
}
