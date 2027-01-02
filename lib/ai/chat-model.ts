import { type LanguageModelMiddleware, wrapLanguageModel } from "ai";
import {
  defaultChainFor,
  modelChainFor,
  paidEscalationAllowed,
} from "./models";
import { AiProviderError, getOpenRouterProvider } from "./provider";

/**
 * Streaming chat model with transparent free-first fallback.
 *
 * The chat chain is tried in order. A model failure (request error, stalled
 * stream, or provider error part) that occurs before the model emits any
 * output chunk transparently advances to the next model in the chain. Once
 * output has been emitted we never switch models mid-stream, so the user
 * never sees duplicated or grafted partial answers.
 *
 * Paid models are filtered out unless AI_ALLOW_PAID=true, even when an
 * operator supplies a custom OPENROUTER_CHAT_MODELS override.
 */

type WrapStreamArgs = Parameters<
  NonNullable<LanguageModelMiddleware["wrapStream"]>
>[0];
type StreamParams = WrapStreamArgs["params"];
type StreamResult = Awaited<
  ReturnType<NonNullable<LanguageModelMiddleware["wrapStream"]>>
>;
type StreamChunk =
  StreamResult["stream"] extends ReadableStream<infer T> ? T : never;

type ProviderChatModel = ReturnType<
  ReturnType<typeof getOpenRouterProvider>["chat"]
>;

export type ChatModelAttempt = {
  model: string;
  outcome: "ok" | "error";
  durationMs: number;
  error?: string;
};

export type CopilotChatModel = {
  model: ReturnType<typeof wrapLanguageModel>;
  attempts: ChatModelAttempt[];
  currentModelId: () => string | undefined;
};

export function isFreeModelId(modelId: string): boolean {
  const id = modelId.trim().toLowerCase();
  return id === "openrouter/free" || id.endsWith(":free");
}

/** Keep the chain unique and drop paid models unless escalation is allowed. */
export function filterChatChain(
  chain: readonly string[],
  allowPaid: boolean,
): string[] {
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const raw of chain) {
    const id = raw.trim();
    if (!id || seen.has(id)) continue;
    if (!allowPaid && !isFreeModelId(id)) continue;
    seen.add(id);
    unique.push(id);
  }
  return unique;
}

export function resolveChatModelChain(
  envChain: readonly string[] | null = modelChainFor("chat"),
): string[] {
  const allowPaid = paidEscalationAllowed();
  const configured = filterChatChain(envChain ?? [], allowPaid);
  if (configured.length > 0) return configured;
  if (allowPaid) return [];
  // Operator override contained only paid ids while escalation is off:
  // stay on the verified free defaults.
  return filterChatChain(defaultChainFor("chat"), false);
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error) return error;
  if (typeof error === "object" && error !== null && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  return "Unknown model error";
}

function isPreOutputChunk(chunk: StreamChunk): boolean {
  return chunk.type === "stream-start" || chunk.type === "response-metadata";
}

function abortError(signal: AbortSignal): Error {
  const reason: unknown = signal.reason;
  if (reason instanceof Error) return reason;
  const error = new Error("The request was aborted.");
  error.name = "AbortError";
  return error;
}

function createDeferredStream(
  buffered: StreamChunk[],
  reader: ReadableStreamDefaultReader<StreamChunk>,
): ReadableStream<StreamChunk> {
  return new ReadableStream<StreamChunk>({
    start(controller) {
      for (const part of buffered) controller.enqueue(part);
    },
    async pull(controller) {
      try {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        controller.enqueue(value);
      } catch (error) {
        controller.error(error);
      }
    },
    async cancel(reason) {
      try {
        await reader.cancel(reason);
      } catch {
        // The reader may already be closed or errored.
      }
    },
  });
}

export function createChatModel(
  options: {
    chain?: readonly string[];
    onAttempt?: (attempt: ChatModelAttempt) => void;
  } = {},
): CopilotChatModel {
  const chain = options.chain
    ? filterChatChain(options.chain, paidEscalationAllowed())
    : resolveChatModelChain();
  if (chain.length === 0) {
    throw new AiProviderError(
      "all_models_failed",
      "No chat models are available in the configured chain.",
    );
  }

  const router = getOpenRouterProvider();
  const entries: Array<{ id: string; model: ProviderChatModel }> = chain.map(
    (id) => ({ id, model: router.chat(id) }),
  );
  const attempts: ChatModelAttempt[] = [];
  let preferredIndex = 0;
  let activeModelId: string | undefined;

  const record = (attempt: ChatModelAttempt) => {
    attempts.push(attempt);
    options.onAttempt?.(attempt);
    if (attempt.outcome === "ok") activeModelId = attempt.model;
    else {
      console.warn("[ai] chat model attempt failed", {
        model: attempt.model,
        durationMs: attempt.durationMs,
        error: attempt.error,
      });
    }
  };

  const middleware: LanguageModelMiddleware = {
    specificationVersion: "v4",
    async wrapStream({ params }: { params: StreamParams }) {
      let lastError: unknown = null;
      const total = entries.length;

      for (let offset = 0; offset < total; offset += 1) {
        const index = (preferredIndex + offset) % total;
        const entry = entries[index];
        if (params.abortSignal?.aborted) {
          throw abortError(params.abortSignal);
        }

        const startedAt = Date.now();
        try {
          const result: StreamResult = await entry.model.doStream(params);
          const reader = result.stream.getReader();
          const buffered: StreamChunk[] = [];

          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              record({
                model: entry.id,
                outcome: "ok",
                durationMs: Date.now() - startedAt,
              });
              preferredIndex = index;
              return {
                ...result,
                stream: createDeferredStream(buffered, reader),
              };
            }
            if (value.type === "error") {
              const providerError = value.error;
              await reader.cancel(providerError).catch(() => undefined);
              throw providerError instanceof Error
                ? providerError
                : new Error(errorMessage(providerError));
            }
            buffered.push(value);
            if (!isPreOutputChunk(value)) {
              record({
                model: entry.id,
                outcome: "ok",
                durationMs: Date.now() - startedAt,
              });
              preferredIndex = index;
              return {
                ...result,
                stream: createDeferredStream(buffered, reader),
              };
            }
          }
        } catch (error) {
          const aborted = params.abortSignal?.aborted === true;
          record({
            model: entry.id,
            outcome: "error",
            durationMs: Date.now() - startedAt,
            error: aborted ? "aborted" : errorMessage(error),
          });
          if (aborted && params.abortSignal) {
            throw abortError(params.abortSignal);
          }
          lastError = error;
        }
      }

      throw new AiProviderError(
        "all_models_failed",
        `All ${total} chat models failed: ${errorMessage(lastError)}`,
      );
    },
  };

  const model = wrapLanguageModel({
    model: entries[0].model,
    middleware,
  });

  return {
    model,
    attempts,
    currentModelId: () => activeModelId,
  };
}
