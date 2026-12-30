import { type NextRequest, NextResponse } from "next/server";
import { arcjetEnabled, chatAj, getArcjetMode } from "@/lib/security/arcjet";
import { arcjetDenyResponse } from "@/lib/security/deny";

type Reason = {
  type?: string;
  reset?: number;
  isRateLimit?: () => boolean;
  isBot?: () => boolean;
  isShield?: () => boolean;
  isEmail?: () => boolean;
  isPromptInjection?: () => boolean;
  isSensitiveInfo?: () => boolean;
};

export type ChatDecision = {
  isDenied: () => boolean;
  isErrored?: () => boolean;
  reason: Reason;
  results?: {
    state?: string;
    conclusion?: string;
    reason?: Reason;
  }[];
};

export type ChatProtector = {
  enabled: boolean;
  mode: "LIVE" | "DRY_RUN";
  protect(
    request: NextRequest,
    options: {
      userId: string;
      requested: number;
      detectPromptInjectionMessage: string;
    },
  ): Promise<ChatDecision>;
};

export const chatProtector: ChatProtector = {
  enabled: arcjetEnabled,
  mode: getArcjetMode(),
  protect: (request, options) => chatAj.protect(request, options),
};

export async function protectChat(
  protector: ChatProtector,
  request: NextRequest,
  options: {
    userId: string;
    requested: number;
    detectPromptInjectionMessage: string;
    requestId: string;
  },
): Promise<Response | null> {
  const { requestId, ...details } = options;
  if (!protector.enabled) {
    if (
      process.env.NODE_ENV === "production" ||
      process.env.ARCJET_MODE === "LIVE"
    ) {
      return NextResponse.json(
        {
          code: "PROTECTION_UNAVAILABLE",
          error: "Research chat protection is not configured. Try again later.",
          requestId,
        },
        { status: 503, headers: { "x-request-id": requestId } },
      );
    }
    console.warn(
      JSON.stringify({
        event: "arcjet.chat.skipped",
        requestId,
        reason: "ARCJET_KEY is not set",
      }),
    );
    return null;
  }

  let decision: ChatDecision;
  try {
    decision = await protector.protect(request, details);
  } catch {
    console.warn(
      JSON.stringify({
        event: "arcjet.chat.error",
        requestId,
        route: "/api/chat",
        fallback: "allow",
      }),
    );
    return null;
  }

  if (protector.mode === "DRY_RUN") {
    console.info(
      JSON.stringify({
        event: "arcjet.chat.dry_run",
        requestId,
        route: "/api/chat",
        results: (decision.results ?? []).map((r) => ({
          state: r.state,
          conclusion: r.conclusion,
          reason: r.reason?.type,
        })),
        matched: (decision.results ?? [])
          .filter((r) => r.conclusion === "DENY")
          .map((r) => r.reason?.type ?? "unknown"),
      }),
    );
    // Arcjet dry-run rules report matches without denying the request.
    // Respect the configured mode even if a decision is marked denied.
    if (!decision.isDenied()) {
      if (decision.isErrored?.()) logDecisionError(requestId);
      return null;
    }
    return null;
  }

  if (decision.isDenied()) {
    const response = arcjetDenyResponse(decision, { requestId });
    const body = (await response.json()) as { error: string; code: string };
    const headers = new Headers(response.headers);
    headers.set("x-request-id", requestId);
    if (decision.reason.isRateLimit?.()) {
      const reset = decision.reason.reset;
      const retryAfter =
        typeof reset === "number" && Number.isFinite(reset) && reset > 0
          ? Math.ceil(reset)
          : 60;
      headers.set("Retry-After", String(retryAfter));
      body.error =
        "You have reached your AI research limit. Try again shortly.";
    } else if (decision.reason.isPromptInjection?.()) {
      body.error =
        "This message looks like an attempt to override the assistant's instructions. Rephrase it as a question about opportunities.";
    }
    console.warn(
      JSON.stringify({
        event: "arcjet.chat.denied",
        requestId,
        route: "/api/chat",
        code: body.code,
      }),
    );
    return NextResponse.json(
      { ...body, requestId },
      { status: response.status, headers },
    );
  }

  if (decision.isErrored?.()) logDecisionError(requestId);
  return null;
}

function logDecisionError(requestId: string) {
  console.warn(
    JSON.stringify({
      event: "arcjet.chat.error",
      requestId,
      route: "/api/chat",
      fallback: "allow",
    }),
  );
}
