import { APICallError } from "ai";

/**
 * Map `/api/chat` failures (and network/offline states) to a user-facing
 * error card. The route returns `{ error, code }` JSON with stable codes.
 */
export type ChatErrorView = {
  code: string;
  title: string;
  message: string;
  retryable: boolean;
  /** The thread was deleted/not owned; offer a fresh thread instead. */
  threadMissing?: boolean;
  /** Prompt-injection rejection: no automatic retry of the same text. */
  injection?: boolean;
};

function codeFromBody(body: string | undefined): string | undefined {
  if (!body) return undefined;
  try {
    const parsed: unknown = JSON.parse(body);
    if (typeof parsed === "object" && parsed !== null && "code" in parsed) {
      const code = (parsed as { code?: unknown }).code;
      return typeof code === "string" ? code : undefined;
    }
  } catch {
    // Non-JSON error body (gateway/proxy); fall through to status mapping.
  }
  return undefined;
}

export function describeChatError(
  error: unknown,
  online: boolean,
): ChatErrorView {
  if (!online) {
    return {
      code: "OFFLINE",
      title: "You appear to be offline",
      message:
        "Check your internet connection, then retry. Your conversation is saved in this thread.",
      retryable: true,
    };
  }

  if (APICallError.isInstance(error)) {
    const code = codeFromBody(error.responseBody) ?? "HTTP_ERROR";
    const status = error.statusCode;

    if (code === "PROMPT_INJECTION_DETECTED") {
      return {
        code,
        title: "Message blocked by safety check",
        message:
          "That message looked like an attempt to override the assistant's instructions. Please rephrase your research question.",
        retryable: false,
        injection: true,
      };
    }

    if (code === "THREAD_NOT_FOUND" || status === 404) {
      return {
        code: "THREAD_NOT_FOUND",
        title: "Research thread unavailable",
        message:
          "This thread no longer exists or belongs to another account. Start a new research thread to continue.",
        retryable: false,
        threadMissing: true,
      };
    }

    if (code === "RATE_LIMITED" || status === 429) {
      return {
        code: "RATE_LIMITED",
        title: "Too many requests",
        message:
          "The Research Copilot is cooling down. Please wait a moment before sending another message.",
        retryable: true,
      };
    }

    if (
      code === "AI_NOT_CONFIGURED" ||
      code === "AI_UNAVAILABLE" ||
      status === 503
    ) {
      return {
        code,
        title: "Copilot models unavailable",
        message:
          "All research models failed to respond. The free model chain may be rate-limited — please try again in a minute.",
        retryable: true,
      };
    }

    if (code === "ONBOARDING_REQUIRED" || status === 403) {
      return {
        code: "ONBOARDING_REQUIRED",
        title: "Complete your profile first",
        message:
          "The Copilot needs your education, location and interests to ground eligibility answers.",
        retryable: false,
      };
    }

    if (code === "NOT_AUTHENTICATED" || status === 401) {
      return {
        code: "NOT_AUTHENTICATED",
        title: "Sign-in required",
        message: "Your session expired. Please sign in again to continue.",
        retryable: false,
      };
    }

    if (status && status >= 500) {
      return {
        code,
        title: "Copilot service error",
        message:
          "The research service hit an unexpected error. Please try again.",
        retryable: true,
      };
    }

    return {
      code,
      title: "Message could not be sent",
      message:
        error.message ||
        "The request was rejected. Check your message and try again.",
      retryable: status !== 400,
    };
  }

  if (error instanceof Error) {
    if (/failed to fetch|networkerror|load failed/i.test(error.message)) {
      return {
        code: "NETWORK",
        title: "Network problem",
        message:
          "The connection to the Research Copilot was interrupted. Check your network and retry.",
        retryable: true,
      };
    }
    return {
      code: "UNKNOWN",
      title: "Something went wrong",
      message:
        error.message || "An unexpected error occurred. Please try again.",
      retryable: true,
    };
  }

  return {
    code: "UNKNOWN",
    title: "Something went wrong",
    message: "An unexpected error occurred. Please try again.",
    retryable: true,
  };
}
