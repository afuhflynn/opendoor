import {
  CHAT_MAX_MESSAGE_CHARS,
  CHAT_MAX_TOTAL_CHARS,
  type ChatRequestBody,
  chatRequestBodySchema,
} from "@/lib/contracts/research";

/**
 * Pure request validation helpers for `/api/chat` so body bounds, latest-user
 * extraction and token estimation are unit-testable without Next/Convex.
 */

export const CHAT_MAX_BODY_BYTES = 256_000;
export const CHAT_MIN_REQUESTED_TOKENS = 1;
export const CHAT_MAX_REQUESTED_TOKENS = 8_000;

export type ChatRequestValidation =
  | { ok: true; data: ChatRequestBody }
  | { ok: false; message: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function serializedLength(value: unknown): number | null {
  try {
    const json = JSON.stringify(value);
    return typeof json === "string" ? json.length : null;
  } catch {
    return null;
  }
}

export function validateChatRequest(input: unknown): ChatRequestValidation {
  const size = serializedLength(input);
  if (size === null) {
    return { ok: false, message: "Request body must be valid JSON." };
  }
  if (size > CHAT_MAX_TOTAL_CHARS) {
    return {
      ok: false,
      message: `Request body is too large (max ${CHAT_MAX_TOTAL_CHARS} characters).`,
    };
  }

  const parsed = chatRequestBodySchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      message: issue?.message ?? "Invalid chat request.",
    };
  }

  const data = parsed.data;
  for (const [index, rawMessage] of data.messages.entries()) {
    const label = `Message ${index + 1}`;
    if (!isRecord(rawMessage)) {
      return { ok: false, message: `${label} is invalid.` };
    }
    const id = rawMessage.id;
    if (typeof id !== "string" || !id.trim() || id.length > 128) {
      return { ok: false, message: `${label} is missing a valid id.` };
    }
    const role = rawMessage.role;
    if (role !== "user" && role !== "assistant" && role !== "system") {
      return { ok: false, message: `${label} has an invalid role.` };
    }
    const parts = rawMessage.parts;
    if (!Array.isArray(parts)) {
      return { ok: false, message: `${label} is missing parts.` };
    }
    for (const rawPart of parts) {
      if (!isRecord(rawPart) || typeof rawPart.type !== "string") {
        return { ok: false, message: `${label} contains an invalid part.` };
      }
      if (rawPart.type === "text") {
        if (typeof rawPart.text !== "string") {
          return { ok: false, message: `${label} contains invalid text.` };
        }
        if (rawPart.text.length > CHAT_MAX_MESSAGE_CHARS) {
          return {
            ok: false,
            message: `${label} exceeds the ${CHAT_MAX_MESSAGE_CHARS} character limit.`,
          };
        }
      }
    }
  }

  return { ok: true, data };
}

/**
 * The latest message when it is a new user turn. Returns null for approval
 * continuations (the last message is the assistant message carrying the
 * approval response) and for empty histories.
 */
export function latestUserMessage(
  messages: ReadonlyArray<unknown>,
): Record<string, unknown> | null {
  if (!Array.isArray(messages) || messages.length === 0) return null;
  const last = messages[messages.length - 1];
  if (!isRecord(last) || last.role !== "user") return null;
  return last;
}

/**
 * Plain text of the last message only when it is a user turn. Approval
 * continuations return undefined so Arcjet prompt-injection checks do not
 * re-scan old prompts and persistence does not duplicate turns.
 */
export function latestUserText(
  messages: ReadonlyArray<unknown>,
): string | undefined {
  const last = latestUserMessage(messages);
  if (!last || !Array.isArray(last.parts)) return undefined;
  const texts: string[] = [];
  for (const part of last.parts) {
    if (
      isRecord(part) &&
      part.type === "text" &&
      typeof part.text === "string" &&
      part.text.trim()
    ) {
      texts.push(part.text.trim());
    }
  }
  const joined = texts.join("\n").trim();
  return joined || undefined;
}

/** Rough ~4 chars/token estimate, clamped to 1–8000 for Arcjet's token bucket. */
export function estimateRequestTokens(latestText: string | undefined): number {
  if (!latestText) return CHAT_MIN_REQUESTED_TOKENS;
  const approx = Math.ceil(latestText.length / 4);
  return Math.min(
    Math.max(approx, CHAT_MIN_REQUESTED_TOKENS),
    CHAT_MAX_REQUESTED_TOKENS,
  );
}
