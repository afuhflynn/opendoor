import { type Citation, citationSchema } from "@/lib/contracts/research";
import { getToolLabel } from "./tool-labels";

/**
 * Grounded citation helpers for the Research Copilot.
 *
 * Citations originate only from stored opportunity sources carried in tool
 * outputs. The registry issues incrementing numeric ids ("1", "2", ...) per
 * chat request so the model can cite `[1]`, `[2]` inline and the UI can
 * resolve them against the same assistant message.
 */

export class CitationRegistry {
  private nextId = 1;

  add(input: Omit<Citation, "id">): Citation {
    const id = String(this.nextId);
    this.nextId += 1;
    return { ...input, id };
  }

  get count(): number {
    return this.nextId - 1;
  }
}

export const CITATION_MARKER_PATTERN = /\[(\d{1,3})\]/g;

export type CitationTextSegment =
  | { type: "text"; text: string }
  | { type: "citation"; id: string; raw: string };

/**
 * Split text into plain segments and numeric citation markers. Unknown
 * markers are still returned as citation segments (with `raw`) so callers
 * can leave them as plain text when resolution fails.
 */
export function splitCitationMarkers(text: string): CitationTextSegment[] {
  if (!text) return [];
  const segments: CitationTextSegment[] = [];
  let lastIndex = 0;
  for (const match of text.matchAll(CITATION_MARKER_PATTERN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      segments.push({ type: "text", text: text.slice(lastIndex, index) });
    }
    segments.push({ type: "citation", id: match[1], raw: match[0] });
    lastIndex = index + match[0].length;
  }
  if (lastIndex < text.length) {
    segments.push({ type: "text", text: text.slice(lastIndex) });
  }
  return segments;
}

export function resolveCitation(
  marker: string,
  citationMap:
    | ReadonlyMap<string, Citation>
    | Readonly<Record<string, Citation>>,
): Citation | undefined {
  const id = marker.replace(/^\[/, "").replace(/\]$/, "").trim();
  if (!/^\d{1,3}$/.test(id)) return undefined;
  const maybeMap = citationMap as Partial<ReadonlyMap<string, Citation>>;
  if (typeof maybeMap.get === "function") {
    return maybeMap.get(id);
  }
  return (citationMap as Readonly<Record<string, Citation>>)[id];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Parse and validate citations attached to a single tool output. */
export function citationsFromToolOutput(output: unknown): Citation[] {
  if (!isRecord(output) || !Array.isArray(output.citations)) return [];
  const citations: Citation[] = [];
  for (const raw of output.citations) {
    const parsed = citationSchema.safeParse(raw);
    if (parsed.success) citations.push(parsed.data);
  }
  return citations;
}

export type CitationMessageLike = {
  parts: ReadonlyArray<{
    type: string;
    state?: unknown;
    output?: unknown;
  }>;
};

/**
 * Collect completed-tool citations from an assistant message, deduped by id
 * and ordered numerically as they were issued.
 */
export function collectCitations(message: CitationMessageLike): Citation[] {
  const byId = new Map<string, Citation>();
  for (const part of message.parts) {
    if (typeof part.type !== "string") continue;
    if (part.type !== "dynamic-tool" && !part.type.startsWith("tool-")) {
      continue;
    }
    if (part.state !== "output-available") continue;
    for (const citation of citationsFromToolOutput(part.output)) {
      if (!byId.has(citation.id)) byId.set(citation.id, citation);
    }
  }
  return Array.from(byId.values()).sort((a, b) => Number(a.id) - Number(b.id));
}

export function citationMapForMessage(
  message: CitationMessageLike,
): Map<string, Citation> {
  return new Map(
    collectCitations(message).map((citation) => [citation.id, citation]),
  );
}

export type ToolPartLike = {
  type: string;
  toolName?: string;
  toolCallId?: string;
  state?: string;
};

const CITATION_LINK_PATTERN = /\[(\d{1,3})\](?!\()/g;

/**
 * Turn bare `[n]` citation markers into internal citation links
 * (`[n](#opendoor-citation-n)`) so the Markdown renderer can map them to
 * hover/popover cards. Markers inside fenced or inline code are left alone,
 * and existing Markdown links with numeric labels are not double-wrapped.
 */
export function linkifyCitationMarkers(markdown: string): string {
  if (!markdown || markdown.indexOf("[") === -1) return markdown;

  const transformPlain = (text: string): string =>
    text.replace(CITATION_LINK_PATTERN, "[$1](#opendoor-citation-$1)");

  const transformSegment = (segment: string): string => {
    // Preserve inline code spans verbatim.
    return segment
      .split(/(`+[^`\n]*?`+)/g)
      .map((piece, index) => (index % 2 === 1 ? piece : transformPlain(piece)))
      .join("");
  };

  // Preserve fenced code blocks verbatim.
  return markdown
    .split(/(```[\s\S]*?```|~~~[\s\S]*?~~~)/g)
    .map((piece, index) => (index % 2 === 1 ? piece : transformSegment(piece)))
    .join("");
}

export function toolNameForPart(part: ToolPartLike): string {
  if (typeof part.toolName === "string" && part.toolName.trim()) {
    return part.toolName.trim();
  }
  if (part.type.startsWith("tool-")) {
    return part.type.slice("tool-".length);
  }
  return part.type;
}

export function extractToolSummary(part: ToolPartLike): {
  toolName: string;
  label: string;
} {
  const toolName = toolNameForPart(part);
  return { toolName, label: getToolLabel(toolName) };
}
