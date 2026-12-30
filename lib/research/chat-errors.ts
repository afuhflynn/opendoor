import { record } from "@/lib/contracts/copilot";

export type ChatErrorInfo = {
  code: string;
  title: string;
  message: string;
  requestId?: string;
  retryAfter?: number;
  retryable: boolean;
};

const TITLES: Record<string, string> = {
  RATE_LIMITED: "Research limit reached",
  PROMPT_INJECTION_DETECTED: "Message blocked",
  SENSITIVE_INFO_DETECTED: "Sensitive information detected",
  BOT_DENIED: "Request blocked",
  SHIELD_DENIED: "Request blocked",
  MODEL_UNAVAILABLE: "AI model unavailable",
  STREAM_FAILED: "Response interrupted",
  OFFLINE: "You're offline",
  NOT_AUTHENTICATED: "Sign in required",
  NOT_FOUND: "Conversation not found",
  CONFLICT: "Conversation is busy",
};

export function chatErrorInfo(
  value: unknown,
  fallbackStatus?: number,
): ChatErrorInfo {
  const data = record(value);
  const code =
    typeof data.code === "string"
      ? data.code
      : fallbackStatus === 429
        ? "RATE_LIMITED"
        : "CHAT_ERROR";
  return {
    code,
    title: TITLES[code] ?? "Something went wrong",
    message:
      typeof data.error === "string"
        ? data.error
        : typeof data.message === "string"
          ? data.message
          : "The research request failed. Try again.",
    ...(typeof data.requestId === "string"
      ? { requestId: data.requestId }
      : {}),
    ...(typeof data.retryAfter === "number"
      ? { retryAfter: data.retryAfter }
      : {}),
    retryable:
      code !== "PROMPT_INJECTION_DETECTED" &&
      code !== "SENSITIVE_INFO_DETECTED" &&
      code !== "INVALID_INPUT" &&
      code !== "NOT_FOUND" &&
      code !== "THREAD_LIMIT",
  };
}

export function parseChatError(error: Error): ChatErrorInfo {
  try {
    const parsed = JSON.parse(error.message) as unknown;
    if (parsed && typeof parsed === "object") return chatErrorInfo(parsed);
  } catch {
    // Non-JSON errors are network or transport failures.
  }
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return chatErrorInfo({
      code: "OFFLINE",
      message: "Reconnect to the internet, then try again.",
    });
  }
  return chatErrorInfo({
    code: "STREAM_FAILED",
    message:
      "The connection was interrupted. Your saved conversation will appear when you reopen it.",
  });
}

export function serializeChatError(info: ChatErrorInfo): string {
  return JSON.stringify({ ...info, error: info.message });
}
