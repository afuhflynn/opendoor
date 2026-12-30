import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  generateText,
  type ModelMessage,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from "ai";
import type { ConvexHttpClient } from "convex/browser";
import { ConvexError } from "convex/values";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { api } from "@/convex/_generated/api";
import {
  encodeParts,
  MAX_CHAT_CHARS,
  record,
  storedToUIMessage,
  titleFromText,
} from "@/lib/contracts/copilot";
import {
  type ChatProtector,
  protectChat,
} from "@/lib/security/chat-protection";
import { settingsFor } from "./models";
import {
  buildCopilotContext,
  buildCopilotInstructions,
  TITLE_INSTRUCTIONS,
} from "./prompts";
import type { ChatModelCandidate } from "./provider";
import { copilotToolApproval, createCopilotTools } from "./tools";

export type ChatDb = Pick<ConvexHttpClient, "query" | "mutation">;

export type ChatDependencies = {
  authenticate(): Promise<
    | { status: "ok"; userId: string; db: ChatDb }
    | { status: "unauthenticated" | "unconfigured" }
  >;
  protector: ChatProtector;
  models(task?: "chat" | "title"): ChatModelCandidate[];
  queueWebSearch(
    userId: string,
    db: ChatDb,
    query: string,
  ): Promise<Record<string, unknown>>;
  memory(userId: string, query: string): Promise<unknown>;
  schedule(task: () => Promise<void>): void;
  firstTokenTimeoutMs?: number;
};

const userMessageSchema = z.object({
  id: z.string().min(1).max(100).optional(),
  role: z.literal("user").optional(),
  text: z.string().optional(),
  parts: z
    .array(
      z.object({
        type: z.literal("text"),
        text: z.string(),
      }),
    )
    .max(10)
    .optional(),
});

const requestSchema = z.object({
  threadId: z.string().min(1).max(100).optional(),
  id: z.string().min(1).max(100).optional(),
  action: z.enum(["message", "retry", "approval"]).default("message"),
  message: userMessageSchema.optional(),
  messages: z.array(z.unknown()).max(200).optional(),
  approval: z
    .object({
      id: z.string().min(1).max(200),
      approved: z.boolean(),
    })
    .optional(),
});

function jsonError(
  status: number,
  code: string,
  error: string,
  requestId: string,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) {
  return Response.json(
    { error, code, requestId, ...extra },
    {
      status,
      headers: {
        "x-request-id": requestId,
        ...(typeof extra.threadId === "string"
          ? { "x-research-thread-id": extra.threadId }
          : {}),
        ...headers,
      },
    },
  );
}

function convexError(error: unknown) {
  const data = error instanceof ConvexError ? record(error.data) : {};
  return {
    code: typeof data.code === "string" ? data.code : "STORAGE_ERROR",
    message:
      typeof data.message === "string"
        ? data.message
        : "The research conversation could not be loaded or saved.",
    retryAfter:
      typeof data.retryAfter === "number" ? data.retryAfter : undefined,
  };
}

function storageError(error: unknown, requestId: string) {
  const e = convexError(error);
  const status =
    e.code === "NOT_FOUND"
      ? 404
      : e.code === "RATE_LIMITED"
        ? 429
        : e.code === "CONFLICT"
          ? 409
          : e.code === "NOT_AUTHENTICATED"
            ? 401
            : e.code === "STORAGE_ERROR"
              ? 503
              : 400;
  const retryAfter =
    e.retryAfter !== undefined
      ? Math.max(1, Math.ceil(e.retryAfter / 1000))
      : 30;
  return jsonError(
    status,
    e.code,
    e.message,
    requestId,
    {},
    status === 429 ? { "Retry-After": String(retryAfter) } : {},
  );
}

export function messageText(message: UIMessage | undefined): string {
  return (
    message?.parts
      .map((p) => (p.type === "text" ? p.text : ""))
      .join("\n")
      .trim() ?? ""
  );
}

/** Bound model history while keeping each user turn and its replies together. */
export function modelHistory(messages: UIMessage[]): UIMessage[] {
  let recent = messages.slice(-30);
  while (recent.length > 1 && recent[0]?.role !== "user") {
    recent = recent.slice(1);
  }
  return recent
    .filter((m) => m.role === "user" || m.role === "assistant")
    .map((m) => ({
      ...m,
      parts: m.parts.filter((p) => p.type !== "data-status"),
    }))
    .filter((m) => m.parts.length > 0);
}

async function readLimitedBody(request: Request): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > 128_000) throw new Error("too_large");
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 128_000) {
      await reader.cancel();
      throw new Error("too_large");
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return null;
  }
}

const OUTPUT_TYPES = new Set([
  "text-delta",
  "tool-input-start",
  "tool-call",
  "tool-result",
  "tool-approval-request",
  "tool-output-denied",
]);

type StreamPart = {
  type: string;
  [key: string]: unknown;
};

/** Wait for useful output so an initial model failure can fall back cleanly. */
async function openModelStream(
  stream: ReadableStream<StreamPart>,
  timeoutMs: number,
) {
  const reader = stream.getReader();
  const buffered: StreamPart[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("Model first-token timeout")),
      timeoutMs,
    );
  });
  try {
    while (true) {
      const item = await Promise.race([reader.read(), timeout]);
      if (item.done) throw new Error("Model returned no output");
      const part = item.value;
      if (part.type === "error" || part.type === "abort") {
        throw new Error("Model failed before producing output");
      }
      buffered.push(part);
      if (OUTPUT_TYPES.has(part.type)) break;
      if (part.type === "finish") throw new Error("Model returned no output");
    }
  } catch (error) {
    void reader.cancel().catch(() => {});
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
  return { reader, buffered };
}

export function createChatHandler(deps: ChatDependencies) {
  return async function POST(request: NextRequest): Promise<Response> {
    const requestId =
      request.headers.get("x-request-id") ?? crypto.randomUUID();

    const auth = await deps.authenticate();
    if (auth.status === "unconfigured") {
      return jsonError(
        503,
        "AUTH_NOT_CONFIGURED",
        "Research chat is not configured yet.",
        requestId,
      );
    }
    if (auth.status !== "ok") {
      return jsonError(
        401,
        "NOT_AUTHENTICATED",
        "Sign in to use Research Copilot.",
        requestId,
      );
    }
    const { userId, db } = auth;

    const origin = request.headers.get("origin");
    if (origin) {
      let sameOrigin = false;
      try {
        const parsedOrigin = new URL(origin);
        sameOrigin =
          parsedOrigin.host ===
            (request.headers.get("host") ?? request.nextUrl.host) ||
          (Boolean(process.env.SITE_URL) &&
            parsedOrigin.origin === new URL(process.env.SITE_URL ?? "").origin);
      } catch {
        sameOrigin = false;
      }
      if (!sameOrigin) {
        return jsonError(
          403,
          "INVALID_ORIGIN",
          "This request did not come from OpenDoor.",
          requestId,
        );
      }
    }

    let body: unknown;
    try {
      body = await readLimitedBody(request);
    } catch {
      return jsonError(
        413,
        "INVALID_INPUT",
        "The request is too large.",
        requestId,
      );
    }
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        400,
        "INVALID_INPUT",
        "Invalid chat request.",
        requestId,
      );
    }
    const input = parsed.data;
    const threadId = input.threadId ?? (input.messages ? input.id : undefined);

    let text = "";
    let messageId: string = crypto.randomUUID();
    if (input.action === "message") {
      const candidate =
        input.message ??
        userMessageSchema.safeParse(input.messages?.[input.messages.length - 1])
          .data;
      text = (
        candidate?.text ??
        candidate?.parts?.map((p) => p.text).join("\n") ??
        ""
      ).trim();
      if (!text || text.length > MAX_CHAT_CHARS) {
        return jsonError(
          400,
          "INVALID_INPUT",
          `Enter a message of 1 to ${MAX_CHAT_CHARS} characters.`,
          requestId,
        );
      }
      messageId = candidate?.id ?? messageId;
    } else if (!threadId) {
      return jsonError(
        400,
        "INVALID_INPUT",
        "A research thread is required.",
        requestId,
      );
    }
    if (input.action === "approval" && !input.approval) {
      return jsonError(
        400,
        "INVALID_APPROVAL",
        "An approval decision is required.",
        requestId,
      );
    }

    let historySize = 0;
    let screenedText = text;
    if (threadId) {
      try {
        const existing = await db.query(api.copilot.getThread, { threadId });
        if (!existing) {
          return jsonError(
            404,
            "NOT_FOUND",
            "Research thread not found.",
            requestId,
          );
        }
        const stored = existing.messages.map(storedToUIMessage);
        historySize = JSON.stringify(modelHistory(stored)).length;
        if (input.action === "retry") {
          screenedText = messageText(
            [...stored].reverse().find((m) => m.role === "user"),
          );
        }
      } catch (error) {
        return storageError(error, requestId);
      }
    }

    const denied = await protectChat(deps.protector, request, {
      userId,
      requested: Math.min(
        60_000,
        2500 + Math.ceil((text.length + historySize) / 4),
      ),
      detectPromptInjectionMessage:
        screenedText || "Confirm the proposed research action.",
      requestId,
    });
    if (denied) return denied;

    const candidates = deps.models("chat");
    if (candidates.length === 0) {
      return jsonError(
        503,
        "MODEL_UNAVAILABLE",
        "The AI model is not configured or is currently unavailable. Try again later.",
        requestId,
        threadId ? { threadId } : {},
      );
    }

    const lockId = crypto.randomUUID();
    let turn: Awaited<ReturnType<typeof begin>>;
    function begin() {
      return db.mutation(api.copilot.beginTurn, {
        ...(threadId ? { threadId } : {}),
        lockId,
        kind: input.action,
        ...(input.action === "message"
          ? { messageId, text, title: titleFromText(text) }
          : {}),
        ...(input.action === "approval" && input.approval
          ? {
              decision: {
                approvalId: input.approval.id,
                approved: input.approval.approved,
              },
            }
          : {}),
      });
    }
    try {
      turn = await begin();
    } catch (error) {
      return storageError(error, requestId);
    }

    const activeThread = turn.threadId;
    if (turn.waitingForApproval) {
      return new Response(null, {
        status: 204,
        headers: {
          "x-research-thread-id": activeThread,
          "x-request-id": requestId,
        },
      });
    }

    const history = turn.messages.map(storedToUIMessage);
    const last = history[history.length - 1];
    const continuation = last?.role === "assistant";
    const responseId = continuation ? last.id : crypto.randomUUID();
    const started = Date.now();
    const controller = new AbortController();
    const overallTimer = setTimeout(() => controller.abort(), 110_000);
    const settings = settingsFor("chat");

    const release = async () => {
      clearTimeout(overallTimer);
      controller.abort();
      await db
        .mutation(api.copilot.releaseTurn, { threadId: activeThread, lockId })
        .catch(() => {});
    };

    let selected: ChatModelCandidate | undefined;
    let output: ReadableStream<StreamPart> | undefined;
    try {
      const latestUser = [...history].reverse().find((m) => m.role === "user");
      const [context, memory] = await Promise.all([
        db.query(api.copilot.context, {}),
        deps.memory(userId, messageText(latestUser)),
      ]);
      const personalContext = buildCopilotContext(context, memory);
      const recent = modelHistory(history);

      for (const candidate of candidates) {
        const attempt = new AbortController();
        const abortAttempt = () => attempt.abort();
        controller.signal.addEventListener("abort", abortAttempt, {
          once: true,
        });
        try {
          const tools = createCopilotTools(
            {
              searchOpportunities: (args) =>
                db.query(api.copilot.searchOpportunities, args),
              getOpportunity: (idOrSlug) =>
                db.query(api.copilot.getOpportunity, { idOrSlug }),
              checkMyEligibility: (opportunityId) =>
                db.query(api.copilot.checkMyEligibility, { opportunityId }),
              listUpcomingDeadlines: (days) =>
                db.query(api.copilot.listUpcomingDeadlines, { days }),
              webResearch: (query) => deps.queueWebSearch(userId, db, query),
              executeApprovedAction: async (name, toolCallId, toolInput) => {
                const result = await db.mutation(
                  api.copilot.executeApprovedAction,
                  {
                    threadId: activeThread,
                    lockId,
                    toolCallId,
                    name,
                    inputJson: JSON.stringify(toolInput),
                  },
                );
                return record(JSON.parse(result));
              },
            },
            history,
          );

          const converted = await convertToModelMessages(recent, {
            tools,
            ignoreIncompleteToolCalls: true,
          });
          // Personal context is separate data placed before the conversation,
          // rather than being mixed into the trusted system instructions.
          const messages: ModelMessage[] = [
            {
              role: "user",
              content: personalContext,
            },
            ...converted,
          ];

          const result = streamText({
            model: candidate.model,
            instructions: buildCopilotInstructions(),
            messages,
            tools,
            toolApproval: copilotToolApproval,
            stopWhen: stepCountIs(6),
            temperature: settings.temperature,
            maxRetries: 0,
            maxOutputTokens: 2000,
            abortSignal: attempt.signal,
            onError: () => {
              console.warn(
                JSON.stringify({
                  event: "copilot.model_error",
                  requestId,
                  model: candidate.id,
                }),
              );
            },
          });

          const opened = await openModelStream(
            result.stream as unknown as ReadableStream<StreamPart>,
            deps.firstTokenTimeoutMs ?? 30_000,
          );
          selected = candidate;
          output = new ReadableStream<StreamPart>({
            start(c) {
              for (const part of opened.buffered) c.enqueue(part);
            },
            async pull(c) {
              try {
                const { done, value } = await opened.reader.read();
                if (done) c.close();
                else c.enqueue(value);
              } catch (error) {
                c.error(error);
              }
            },
            cancel(reason) {
              controller.abort();
              return opened.reader.cancel(reason);
            },
          });
          break;
        } catch {
          attempt.abort();
          console.warn(
            JSON.stringify({
              event: "copilot.model_fallback",
              requestId,
              model: candidate.id,
            }),
          );
          if (controller.signal.aborted) break;
        }
      }
    } catch (error) {
      await release();
      console.error(
        JSON.stringify({ event: "copilot.prepare_failed", requestId }),
      );
      const e = convexError(error);
      return jsonError(
        503,
        "MODEL_UNAVAILABLE",
        e.code === "STORAGE_ERROR"
          ? "The research response could not be started. Try again."
          : e.message,
        requestId,
        { threadId: activeThread },
      );
    }

    if (!selected || !output) {
      await db
        .mutation(api.copilot.finishTurn, {
          threadId: activeThread,
          lockId,
          messageId: responseId,
          parts: continuation
            ? encodeParts([
                ...last.parts,
                {
                  type: "data-status",
                  data: { status: "error" },
                } as UIMessage["parts"][number],
              ])
            : [],
          run: {
            model: candidates
              .map((c) => c.id)
              .join(",")
              .slice(0, 300),
            provider: "openrouter",
            latencyMs: Date.now() - started,
            outcome: "error",
          },
        })
        .catch(async () => {
          await release();
        });
      clearTimeout(overallTimer);
      return jsonError(
        503,
        "MODEL_UNAVAILABLE",
        "The AI model is unavailable right now. Your message is saved; try again.",
        requestId,
        { threadId: activeThread },
      );
    }

    const model = selected;
    let failed = false;
    let promptTokens = 0;
    let completionTokens = 0;
    const tracked = output.pipeThrough(
      new TransformStream<StreamPart, StreamPart>({
        transform(part, c) {
          if (part.type === "error") failed = true;
          if (part.type === "finish-step") {
            const usage = record(part.usage);
            if (typeof usage.inputTokens === "number") {
              promptTokens += usage.inputTokens;
            }
            if (typeof usage.outputTokens === "number") {
              completionTokens += usage.outputTokens;
            }
          }
          c.enqueue(part);
        },
        flush() {},
      }),
    );

    const onError = () => {
      failed = true;
      return JSON.stringify({
        code: "STREAM_FAILED",
        message:
          "The response was interrupted. Check the saved conversation and try again.",
        requestId,
      });
    };

    const inner = toUIMessageStream({
      stream: tracked as unknown as Parameters<
        typeof toUIMessageStream
      >[0]["stream"],
      onError,
      sendReasoning: false,
      sendFinish: false,
      originalMessages: history,
      generateMessageId: () => responseId,
    });

    const stream = createUIMessageStream({
      originalMessages: history,
      generateId: () => responseId,
      onError,
      execute: async ({ writer }) => {
        const reader = inner.getReader();
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value.type === "error") failed = true;
            writer.write(value);
          }
        } finally {
          reader.releaseLock();
        }
        if (failed) {
          writer.write({
            type: "data-status",
            data: { status: "error" },
          });
        } else if (controller.signal.aborted) {
          writer.write({
            type: "data-status",
            data: { status: "aborted" },
          });
        }
        writer.write({ type: "finish" });
      },
      onEnd: async ({ responseMessage, isAborted }) => {
        clearTimeout(overallTimer);
        try {
          const parts = [...(responseMessage?.parts ?? [])];
          if (isAborted && !parts.some((p) => p.type === "data-status")) {
            parts.push({
              type: "data-status",
              data: { status: "aborted" },
            } as UIMessage["parts"][number]);
          }
          await db.mutation(api.copilot.finishTurn, {
            threadId: activeThread,
            lockId,
            messageId: responseId,
            parts: encodeParts(parts),
            run: {
              model: model.id,
              provider: model.provider,
              promptTokens,
              completionTokens,
              latencyMs: Date.now() - started,
              outcome: failed || isAborted ? "error" : "ok",
            },
          });
        } catch {
          console.error(
            JSON.stringify({ event: "copilot.persist_failed", requestId }),
          );
          await release();
          return;
        }

        if (turn.firstTurn && !failed && !isAborted) {
          deps.schedule(async () => {
            const titleModel = deps.models("title")[0];
            if (!titleModel) return;
            try {
              const generated = await generateText({
                model: titleModel.model,
                instructions: TITLE_INSTRUCTIONS,
                prompt: messageText(history[history.length - 1]).slice(0, 1000),
                temperature: 0.3,
                maxOutputTokens: 40,
                maxRetries: 0,
                abortSignal: AbortSignal.timeout(10_000),
              });
              const title = generated.text
                .split("\n")[0]
                ?.replace(/^["'#\s]+|["'.\s]+$/g, "")
                .trim()
                .slice(0, 80);
              if (title) {
                await db.mutation(api.copilot.setGeneratedTitle, {
                  threadId: activeThread,
                  title,
                });
              }
            } catch {
              console.warn(
                JSON.stringify({ event: "copilot.title_fallback", requestId }),
              );
            }
          });
        }
      },
    });

    return createUIMessageStreamResponse({
      stream,
      headers: {
        "x-research-thread-id": activeThread,
        "x-request-id": requestId,
        "Cache-Control": "no-store",
      },
      consumeSseStream: ({ stream: copy }) => {
        const consumed = (async () => {
          const reader = copy.getReader();
          try {
            while (!(await reader.read()).done) {
              // Keep the server side running so the reply is saved even if
              // the browser disconnects or reloads.
            }
          } catch {
            // The main stream reports and persists failures.
          }
        })();
        deps.schedule(() => consumed);
      },
    });
  };
}
