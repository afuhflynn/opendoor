import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  stepCountIs,
  streamText,
  toUIMessageStream,
  type UIMessage,
  validateUIMessages,
} from "ai";
import { type NextRequest, NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { getToolApprovalSecret } from "@/lib/ai/approval-secret";
import { createChatModel } from "@/lib/ai/chat-model";
import {
  CHAT_MAX_BODY_BYTES,
  estimateRequestTokens,
  latestUserMessage,
  latestUserText,
  validateChatRequest,
} from "@/lib/ai/chat-request";
import { CitationRegistry } from "@/lib/ai/citations";
import { loadCopilotContext } from "@/lib/ai/context";
import {
  encodePersistedMessage,
  encodePersistedMessages,
} from "@/lib/ai/message-codec";
import { buildCopilotSystemPrompt } from "@/lib/ai/prompts";
import { isAiConfigured } from "@/lib/ai/provider";
import { createCopilotTools } from "@/lib/ai/tools";
import { authServer } from "@/lib/auth-server";
import { chatAj, protectIfConfigured } from "@/lib/security/arcjet";

/**
 * Research Copilot chat endpoint (Phase 5 plan §5).
 *
 * Stateless AI SDK 7 stream route:
 *   auth + onboarding gate -> config/body validation -> Arcjet ->
 *   thread ownership + durable user turn -> context + grounded tools ->
 *   streamText (free-first fallback model, signed approvals) ->
 *   UI message stream; transcript + AI run record persisted in `onEnd`.
 *
 * Runs on the default Node.js runtime (Next 16 Cache Components disallows
 * the explicit `runtime` segment export; the default is already Node.js).
 */

export const maxDuration = 60;

const APPROVAL_TOOL_NAMES = {
  saveOpportunity: "user-approval",
  createApplication: "user-approval",
  addApplicationTask: "user-approval",
  deepResearch: "user-approval",
} as const;

function chatError(
  status: number,
  code: string,
  error: string,
  extra?: Record<string, unknown>,
) {
  return NextResponse.json({ error, code, ...extra }, { status });
}

function convexErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const data = (error as { data?: unknown }).data;
  if (typeof data !== "object" || data === null) return undefined;
  const code = (data as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
}

/**
 * Thread ownership and malformed-id failures both map to 404 so the client
 * can offer a fresh thread instead of leaking Convex internals.
 */
function isThreadLookupError(error: unknown): boolean {
  if (convexErrorCode(error) === "NOT_FOUND") return true;
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /not found|invalid.{0,12}id|id.{0,12}invalid|does not match the validator/i.test(
    message,
  );
}

function isWebResearchEnabled(): boolean {
  return process.env.RESEARCH_AGENT_ENABLED?.trim().toLowerCase() === "true";
}

export async function POST(request: NextRequest) {
  if (!authServer) {
    return chatError(
      503,
      "AUTH_NOT_CONFIGURED",
      "Authentication is not configured on this server.",
    );
  }
  // Local non-null binding so the narrowing survives into stream callbacks.
  const auth = authServer;

  // 1. Auth: valid session + verified Convex user + completed onboarding.
  const token = await auth.getToken().catch(() => null);
  if (!token) {
    return chatError(
      401,
      "NOT_AUTHENTICATED",
      "Sign in to use the Research Copilot.",
    );
  }

  const [convexUser, profile] = await Promise.all([
    auth.fetchAuthQuery(api.auth.getCurrentUser, {}).catch(() => null),
    auth.fetchAuthQuery(api.profiles.getMine, {}).catch(() => null),
  ]);
  const userId = convexUser?._id
    ? String(convexUser._id)
    : profile?.userId
      ? String(profile.userId)
      : undefined;
  if (!userId) {
    return chatError(
      401,
      "NOT_AUTHENTICATED",
      "A verified account is required to use the Research Copilot.",
    );
  }
  if (!profile || !profile.onboardingCompletedAt) {
    return chatError(
      403,
      "ONBOARDING_REQUIRED",
      "Complete your profile setup before using the Research Copilot.",
    );
  }

  // 2. Model configuration.
  if (!isAiConfigured()) {
    return chatError(
      503,
      "AI_NOT_CONFIGURED",
      "The Research Copilot model is not configured. Please try again later.",
    );
  }

  // 3. Body size + parse + contract validation.
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (Number.isFinite(contentLength) && contentLength > CHAT_MAX_BODY_BYTES) {
    return chatError(
      413,
      "INVALID_INPUT",
      "The chat request is too large. Please start a shorter conversation.",
    );
  }

  const rawBody = await request.text().catch(() => "");
  if (!rawBody || rawBody.length > CHAT_MAX_BODY_BYTES) {
    return chatError(
      413,
      "INVALID_INPUT",
      "The chat request is too large or empty.",
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return chatError(
      400,
      "INVALID_INPUT",
      "The request body must be valid JSON.",
    );
  }

  const validation = validateChatRequest(parsedBody);
  if (!validation.ok) {
    return chatError(400, "INVALID_INPUT", validation.message);
  }
  const { id: threadId, messages: rawMessages } = validation.data;

  // 4. Arcjet: token bucket + prompt-injection detection on new user text.
  const latestText = latestUserText(rawMessages);
  const requestedTokens = estimateRequestTokens(latestText);
  const denied = await protectIfConfigured(chatAj, request, {
    userId,
    requested: requestedTokens,
    detectPromptInjectionMessage: latestText,
  });
  if (denied) return denied;

  // 5. Thread ownership (required for both new turns and approval
  //    continuations, which do not carry a fresh user message).
  let threadOwned = false;
  try {
    const thread = await auth.fetchAuthQuery(api.research.getThread, {
      threadId: threadId as Id<"researchThreads">,
    });
    threadOwned = thread !== null;
  } catch (error) {
    if (isThreadLookupError(error)) {
      return chatError(
        404,
        "THREAD_NOT_FOUND",
        "This research thread no longer exists. Start a new research thread.",
      );
    }
    console.error("[chat] thread lookup failed", error);
    return chatError(
      500,
      "INTERNAL_ERROR",
      "Could not load the research thread.",
    );
  }
  if (!threadOwned) {
    return chatError(
      404,
      "THREAD_NOT_FOUND",
      "This research thread no longer exists. Start a new research thread.",
    );
  }

  // 5b. Persist a new user turn before streaming so prompts survive failed
  //     generations. Approval continuations have an assistant last message
  //     and are synced wholesale in onEnd.
  const lastUser = latestUserMessage(rawMessages);
  if (lastUser) {
    const encodedUserMessage = encodePersistedMessage(
      lastUser as unknown as UIMessage,
    );
    if (encodedUserMessage) {
      try {
        await auth.fetchAuthMutation(api.research.persistUserTurn, {
          threadId: threadId as Id<"researchThreads">,
          message: encodedUserMessage,
        });
      } catch (error) {
        if (isThreadLookupError(error)) {
          return chatError(
            404,
            "THREAD_NOT_FOUND",
            "This research thread no longer exists. Start a new research thread.",
          );
        }
        console.error("[chat] persist user turn failed", error);
        return chatError(
          500,
          "INTERNAL_ERROR",
          "Your message could not be saved. Please try again.",
        );
      }
    }
  }

  // 6. Server-side context, memory and grounded tools.
  const webResearchEnabled = isWebResearchEnabled();
  const citationRegistry = new CitationRegistry();

  const contextBundle = await loadCopilotContext({
    userId: profile.userId ?? userId,
    query: latestText,
    fetchQuery: auth.fetchAuthQuery,
  });

  const systemPrompt = buildCopilotSystemPrompt({
    context: contextBundle.context,
    memoryContext: contextBundle.memoryContext,
    webResearchEnabled,
    today: new Date(),
  });

  const deepResearchEnabled = webResearchEnabled;
  const tools = createCopilotTools({
    fetchQuery: auth.fetchAuthQuery,
    fetchMutation: auth.fetchAuthMutation,
    citations: citationRegistry,
    userId,
    threadId,
    flags: { webResearchEnabled, deepResearchEnabled },
  });

  // 7. Validate + convert client messages against the current tool schemas.
  let validatedMessages: UIMessage[];
  try {
    validatedMessages = await validateUIMessages({
      messages: rawMessages,
      tools,
    });
  } catch (error) {
    console.warn("[chat] UI message validation failed", error);
    return chatError(
      400,
      "INVALID_MESSAGES",
      "Some chat messages were invalid. Start a new message or research thread.",
    );
  }

  let modelMessages: Awaited<ReturnType<typeof convertToModelMessages>>;
  try {
    modelMessages = await convertToModelMessages(validatedMessages, { tools });
  } catch (error) {
    console.warn("[chat] model message conversion failed", error);
    return chatError(
      400,
      "INVALID_MESSAGES",
      "The conversation could not be processed. Try sending a shorter message.",
    );
  }

  // 8. Model chain (free-first fallback before first output chunk).
  let chatModel: ReturnType<typeof createChatModel>;
  try {
    chatModel = createChatModel();
  } catch (error) {
    console.error("[chat] model initialization failed", error);
    return chatError(
      503,
      "AI_UNAVAILABLE",
      "All research models are currently unavailable. Please try again shortly.",
    );
  }

  const startedAt = Date.now();
  let runOutcome: "ok" | "error" = "ok";

  const streamStart = (() => {
    try {
      return {
        ok: true as const,
        result: streamText({
          model: chatModel.model,
          system: systemPrompt,
          messages: modelMessages,
          tools,
          toolApproval: APPROVAL_TOOL_NAMES,
          experimental_toolApprovalSecret: getToolApprovalSecret(),
          stopWhen: stepCountIs(6),
          temperature: 0.4,
          maxRetries: 0,
          abortSignal: request.signal,
        }),
      };
    } catch (error) {
      return { ok: false as const, error };
    }
  })();

  if (!streamStart.ok) {
    console.error("[chat] stream initialization failed", streamStart.error);
    return chatError(
      503,
      "AI_UNAVAILABLE",
      "The Research Copilot could not start a response. Please try again.",
    );
  }
  const result = streamStart.result;

  // 9. UI message stream with durable transcript sync + run metrics.
  const uiStream = toUIMessageStream({
    stream: result.stream,
    tools,
    originalMessages: validatedMessages,
    onError: (error) => {
      runOutcome = "error";
      console.error("[chat] stream error", {
        error: error instanceof Error ? error.message : String(error),
        attempts: chatModel.attempts,
      });
      return "The model is unavailable right now. Please try again.";
    },
    onEnd: async ({ messages, outcome }) => {
      if (outcome.status === "failed") runOutcome = "error";

      // 9a. Durable transcript sync (idempotent upsert by client message id).
      try {
        const encodedMessages = encodePersistedMessages(messages);
        if (encodedMessages.length > 0) {
          await auth.fetchAuthMutation(api.research.syncThreadMessages, {
            threadId: threadId as Id<"researchThreads">,
            messages: encodedMessages,
          });
        }
      } catch (error) {
        // Persistence must never break the already-streamed answer.
        console.error("[chat] transcript sync failed", error);
      }

      // 9b. AI run record for cost/latency observability (best effort).
      try {
        const usage = await Promise.resolve(result.usage).catch(() => null);
        await auth.fetchAuthMutation(api.research.recordAiRun, {
          task: "chat",
          model: chatModel.currentModelId() ?? "unknown",
          provider: "openrouter",
          ...(usage?.inputTokens !== undefined
            ? { promptTokens: usage.inputTokens }
            : {}),
          ...(usage?.outputTokens !== undefined
            ? { completionTokens: usage.outputTokens }
            : {}),
          latencyMs: Date.now() - startedAt,
          outcome: runOutcome,
        });
      } catch (error) {
        console.warn("[chat] recordAiRun failed", error);
      }
    },
  });

  return createUIMessageStreamResponse({ stream: uiStream });
}
