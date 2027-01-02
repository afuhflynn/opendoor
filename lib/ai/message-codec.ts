import type { UIMessage } from "ai";
import {
  type PersistedResearchMessage,
  type PersistedResearchMessageInput,
  type PersistedResearchMessagePart,
  researchMessagePartSchema,
  researchRoleSchema,
} from "@/lib/contracts/research";

/**
 * Pure encode/decode between AI SDK `UIMessage` parts and the durable
 * `researchMessages` subset stored in Convex. Unknown/transient parts
 * (reasoning, data, files, sources) are skipped; text and tool parts survive
 * reloads and approval continuations.
 */

type LoosePart = {
  type?: unknown;
  text?: unknown;
  toolCallId?: unknown;
  toolName?: unknown;
  state?: unknown;
  input?: unknown;
  output?: unknown;
  errorText?: unknown;
  approval?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeStringify(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  try {
    const json = JSON.stringify(value);
    return typeof json === "string" ? json : undefined;
  } catch {
    return undefined;
  }
}

function parseJson(raw: string | undefined): unknown {
  if (raw === undefined) return undefined;
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed;
  } catch {
    return undefined;
  }
}

export function encodePersistedPart(
  rawPart: unknown,
): PersistedResearchMessagePart | null {
  if (!isRecord(rawPart)) return null;
  const part = rawPart as LoosePart;
  if (typeof part.type !== "string" || !part.type) return null;

  if (part.type === "text") {
    if (typeof part.text !== "string") return null;
    return { type: "text", text: part.text };
  }

  if (part.type === "step-start") {
    return { type: "step-start" };
  }

  const isDynamic = part.type === "dynamic-tool";
  const isTool = isDynamic || part.type.startsWith("tool-");
  if (!isTool) return null;
  if (typeof part.toolCallId !== "string" || !part.toolCallId) return null;

  const toolName = isDynamic
    ? typeof part.toolName === "string" && part.toolName
      ? part.toolName
      : null
    : part.type.slice("tool-".length);
  if (!toolName) return null;

  const encoded: PersistedResearchMessagePart = {
    type: part.type,
    toolCallId: part.toolCallId,
    toolName,
  };
  if (typeof part.state === "string" && part.state) {
    encoded.state = part.state;
  }
  const inputJson = safeStringify(part.input);
  if (inputJson !== undefined) encoded.inputJson = inputJson;
  const outputJson = safeStringify(part.output);
  if (outputJson !== undefined) encoded.outputJson = outputJson;
  if (typeof part.errorText === "string" && part.errorText) {
    encoded.errorText = part.errorText;
  }
  const approvalJson = safeStringify(part.approval);
  if (approvalJson !== undefined && approvalJson !== "null") {
    encoded.approvalJson = approvalJson;
  }
  return encoded;
}

export function encodePersistedMessage(
  message: UIMessage,
): PersistedResearchMessageInput | null {
  const clientId = message.id.trim().slice(0, 128);
  if (!clientId) return null;
  const role = researchRoleSchema.safeParse(message.role);
  if (!role.success) return null;

  const parts: PersistedResearchMessagePart[] = [];
  for (const rawPart of message.parts ?? []) {
    const encoded = encodePersistedPart(rawPart);
    if (encoded) parts.push(encoded);
  }
  if (parts.length === 0) return null;

  return { clientId, role: role.data, parts };
}

export function encodePersistedMessages(
  messages: ReadonlyArray<UIMessage>,
): PersistedResearchMessageInput[] {
  const encoded: PersistedResearchMessageInput[] = [];
  for (const message of messages) {
    const item = encodePersistedMessage(message);
    if (item) encoded.push(item);
  }
  return encoded;
}

const TOOL_STATES = new Set([
  "input-streaming",
  "input-available",
  "approval-requested",
  "approval-responded",
  "output-available",
  "output-error",
  "output-denied",
]);

function resolveToolState(
  rawState: string | undefined,
  hasOutput: boolean,
  errorText: string | undefined,
  hasApproval: boolean,
): string {
  let state =
    rawState && TOOL_STATES.has(rawState)
      ? rawState
      : errorText
        ? "output-error"
        : hasOutput
          ? "output-available"
          : "input-available";

  // Approval states require an approval object to render; fall back safely
  // when a persisted row is malformed.
  if (
    (state === "approval-requested" || state === "approval-responded") &&
    !hasApproval
  ) {
    state = hasOutput ? "output-available" : "input-available";
  }
  return state;
}

export type PersistedMessageRowLike = Pick<
  PersistedResearchMessage,
  "_id" | "clientId" | "role" | "parts"
> & { createdAt?: number };

export function decodePersistedPart(
  rawPart: PersistedResearchMessagePart,
): UIMessage["parts"][number] | null {
  const part = researchMessagePartSchema.safeParse(rawPart);
  if (!part.success) return null;
  const data = part.data;

  if (data.type === "text") {
    if (typeof data.text !== "string") return null;
    return {
      type: "text",
      text: data.text,
      state: "done",
    } as UIMessage["parts"][number];
  }

  if (data.type === "step-start") {
    return { type: "step-start" } as UIMessage["parts"][number];
  }

  const isDynamic = data.type === "dynamic-tool";
  const isTool = isDynamic || data.type.startsWith("tool-");
  if (!isTool) return null;
  if (!data.toolCallId) return null;
  if (isDynamic && !data.toolName) return null;

  const input = parseJson(data.inputJson);
  const output = parseJson(data.outputJson);
  const approvalRaw = parseJson(data.approvalJson);
  const approval =
    isRecord(approvalRaw) && typeof approvalRaw.id === "string"
      ? approvalRaw
      : undefined;
  const state = resolveToolState(
    data.state,
    output !== undefined,
    data.errorText,
    approval !== undefined,
  );

  const decoded: Record<string, unknown> = {
    type: data.type,
    toolCallId: data.toolCallId,
    state,
  };
  if (isDynamic || data.toolName) {
    decoded.toolName = data.toolName ?? data.type.slice("tool-".length);
  }
  if (input !== undefined) {
    decoded.input = input;
  } else if (state !== "input-streaming") {
    decoded.input = {};
  }
  if (output !== undefined) decoded.output = output;
  if (data.errorText) decoded.errorText = data.errorText;
  if (approval) decoded.approval = approval;

  return decoded as unknown as UIMessage["parts"][number];
}

export function decodePersistedMessages(
  rows: ReadonlyArray<PersistedMessageRowLike>,
): UIMessage[] {
  const messages: UIMessage[] = [];
  for (const row of rows) {
    const role = researchRoleSchema.safeParse(row.role);
    if (!role.success) continue;
    const id = (row.clientId ?? row._id ?? "").trim();
    if (!id) continue;

    const parts: UIMessage["parts"] = [];
    for (const rawPart of row.parts ?? []) {
      const part = decodePersistedPart(rawPart);
      if (part) parts.push(part);
    }
    if (parts.length === 0) continue;
    messages.push({ id, role: role.data, parts });
  }
  return messages;
}
