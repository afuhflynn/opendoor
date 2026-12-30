import type { UIMessage } from "ai";
import { z } from "zod";

export const MAX_CHAT_CHARS = 4000;

export const storedPartSchema = z.looseObject({
  type: z.string().min(1).max(100),
});

export type StoredPart = {
  type: string;
  text?: string;
  toolName?: string;
  state?: string;
  inputJson?: string;
  outputJson?: string;
  partJson?: string;
};

export function encodeParts(parts: UIMessage["parts"]): StoredPart[] {
  return parts.map((part) => {
    const json = JSON.parse(JSON.stringify(part)) as Record<string, unknown>;
    const result: StoredPart = {
      type: part.type,
      partJson: JSON.stringify(json),
    };
    if (typeof json.text === "string") result.text = json.text;
    if (typeof json.state === "string") result.state = json.state;
    if (part.type.startsWith("tool-")) {
      result.toolName = part.type.slice(5);
    } else if (typeof json.toolName === "string") {
      result.toolName = json.toolName;
    }
    return result;
  });
}

export function decodeParts(parts: StoredPart[]): UIMessage["parts"] {
  const decoded: unknown[] = [];
  for (const part of parts) {
    if (part.partJson) {
      decoded.push(storedPartSchema.parse(JSON.parse(part.partJson)));
    } else if (part.type === "text" && part.text !== undefined) {
      decoded.push({ type: "text", text: part.text });
    }
  }
  return decoded as UIMessage["parts"];
}

export function storedToUIMessage(message: {
  _id: string;
  messageId?: string;
  role: "user" | "assistant" | "system";
  parts: StoredPart[];
}): UIMessage {
  return {
    id: message.messageId ?? message._id,
    role: message.role,
    parts: decodeParts(message.parts),
  };
}

export function titleFromText(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "New research";
  if (clean.length <= 64) return clean;
  const cut = clean.slice(0, 64);
  const space = cut.lastIndexOf(" ");
  return `${(space > 30 ? cut.slice(0, space) : cut).trim()}…`;
}

export type Citation = {
  id: string;
  sourceKey: string;
  opportunityId: string;
  opportunityTitle: string;
  title: string;
  url: string;
  quote: string;
  lastCheckedAt: string | null;
  isDemo: boolean;
};

export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (
      (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username &&
      !url.password
    ) {
      return url.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function collectCitations(messages: UIMessage[]): Citation[] {
  const citations = new Map<string, Citation>();
  for (const message of messages) {
    for (const part of message.parts) {
      const output = record(record(part).output);
      if (!Array.isArray(output.citations)) continue;
      for (const value of output.citations) {
        const c = record(value);
        if (
          typeof c.id === "string" &&
          typeof c.sourceKey === "string" &&
          safeHttpUrl(c.url)
        ) {
          citations.set(c.id, c as unknown as Citation);
        }
      }
    }
  }
  return [...citations.values()];
}

export const SIDE_EFFECT_TOOLS = [
  "saveOpportunity",
  "createApplication",
  "addApplicationTask",
] as const;

export function isSideEffectTool(name: string): boolean {
  return (SIDE_EFFECT_TOOLS as readonly string[]).includes(name);
}

export function toolNameOf(part: unknown): string | null {
  const p = record(part);
  if (p.type === "dynamic-tool" && typeof p.toolName === "string") {
    return p.toolName;
  }
  if (typeof p.type === "string" && p.type.startsWith("tool-")) {
    return p.type.slice(5);
  }
  return null;
}
