import { NextResponse } from "next/server";

type ArcjetDecisionLike = {
  isDenied: () => boolean;
  isErrored?: () => boolean;
  reason: {
    isRateLimit?: () => boolean;
    isBot?: () => boolean;
    isShield?: () => boolean;
    isEmail?: () => boolean;
    isPromptInjection?: () => boolean;
    isSensitiveInfo?: () => boolean;
  };
};

export function arcjetDenyResponse(
  decision: ArcjetDecisionLike,
  options?: { requestId?: string },
) {
  const headers = new Headers();
  if (options?.requestId) headers.set("x-request-id", options.requestId);

  if (decision.reason.isRateLimit?.()) {
    return NextResponse.json(
      {
        error: "Too many requests. Please try again later.",
        code: "RATE_LIMITED",
      },
      { status: 429, headers },
    );
  }

  if (decision.reason.isBot?.()) {
    return NextResponse.json(
      { error: "Automated traffic is not allowed.", code: "BOT_DENIED" },
      { status: 403, headers },
    );
  }

  if (decision.reason.isShield?.()) {
    return NextResponse.json(
      { error: "Request blocked by security rules.", code: "SHIELD_DENIED" },
      { status: 403, headers },
    );
  }

  if (decision.reason.isEmail?.()) {
    return NextResponse.json(
      { error: "Invalid email address.", code: "INVALID_EMAIL" },
      { status: 400, headers },
    );
  }

  if (decision.reason.isPromptInjection?.()) {
    return NextResponse.json(
      {
        error: "That message could not be processed safely.",
        code: "PROMPT_INJECTION_DETECTED",
      },
      { status: 400, headers },
    );
  }

  if (decision.reason.isSensitiveInfo?.()) {
    return NextResponse.json(
      {
        error: "Sensitive information was detected.",
        code: "SENSITIVE_INFO_DETECTED",
      },
      { status: 400, headers },
    );
  }

  return NextResponse.json(
    { error: "Request denied.", code: "DENIED" },
    { status: 403, headers },
  );
}
