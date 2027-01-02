"use client";

import type { UIMessage } from "ai";
import { RefreshCw, Sparkles } from "lucide-react";
import { useMemo } from "react";
import { Markdown } from "@/components/markdown";
import { Button } from "@/components/ui/button";
import { collectCitations, linkifyCitationMarkers } from "@/lib/ai/citations";
import { cn } from "@/lib/utils";
import { CitationAnchor, CitationMapProvider } from "./citation-chip";
import { SourcesStrip } from "./sources-strip";
import { isToolTracePart, ToolTrace, type ToolTracePart } from "./tool-trace";

type TextSegment = {
  kind: "text";
  key: string;
  text: string;
};

type ToolsSegment = {
  kind: "tools";
  key: string;
  parts: ToolTracePart[];
};

type Segment = TextSegment | ToolsSegment;

function buildSegments(message: UIMessage): Segment[] {
  const segments: Segment[] = [];
  message.parts.forEach((part, index) => {
    if (part.type === "text" && typeof part.text === "string" && part.text) {
      segments.push({ kind: "text", key: `text-${index}`, text: part.text });
      return;
    }
    if (isToolTracePart(part)) {
      const last = segments[segments.length - 1];
      if (last && last.kind === "tools") {
        last.parts.push(part);
      } else {
        segments.push({
          kind: "tools",
          key: `tools-${index}`,
          parts: [part],
        });
      }
    }
  });
  return segments;
}

function userText(message: UIMessage): string {
  return message.parts
    .filter(
      (part): part is { type: "text"; text: string } =>
        part.type === "text" && typeof part.text === "string",
    )
    .map((part) => part.text)
    .join("\n")
    .trim();
}

export function ResearchMessage({
  message,
  streaming = false,
  canRegenerate = false,
  onRegenerate,
  onApprovalResponse,
}: {
  message: UIMessage;
  streaming?: boolean;
  canRegenerate?: boolean;
  onRegenerate?: () => void;
  onApprovalResponse: (approvalId: string, approved: boolean) => void;
}) {
  const citations = useMemo(() => collectCitations(message), [message]);
  const segments = useMemo(() => buildSegments(message), [message]);

  if (message.role === "user") {
    const text = userText(message);
    if (!text) return null;
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] rounded-2xl rounded-br-md bg-primary px-3.5 py-2.5 text-[15px] leading-6 text-primary-foreground shadow-soft sm:max-w-[80%]">
          <p className="whitespace-pre-wrap break-words">{text}</p>
        </div>
      </div>
    );
  }

  if (message.role !== "assistant") return null;

  const hasVisibleContent = segments.some((segment) =>
    segment.kind === "text"
      ? segment.text.trim().length > 0
      : segment.parts.length > 0,
  );

  return (
    <CitationMapProvider citations={citations}>
      <div className="group/assistant flex gap-3">
        <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground shadow-soft">
          <Sparkles className="size-4" aria-hidden />
        </span>

        <div className="min-w-0 flex-1 space-y-3">
          {!hasVisibleContent ? (
            <div className="flex items-center gap-2 py-1 text-sm text-muted-foreground">
              <span className="flex gap-1" aria-hidden>
                <span className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                <span className="size-1.5 animate-bounce rounded-full bg-primary" />
              </span>
              Researching the catalogue…
            </div>
          ) : (
            segments.map((segment) => {
              if (segment.kind === "tools") {
                return (
                  <ToolTrace
                    key={segment.key}
                    parts={segment.parts}
                    onRespond={onApprovalResponse}
                  />
                );
              }
              return (
                <Markdown
                  key={segment.key}
                  content={linkifyCitationMarkers(segment.text)}
                  streaming={streaming}
                  components={{ a: CitationAnchor }}
                />
              );
            })
          )}

          {citations.length > 0 ? <SourcesStrip citations={citations} /> : null}

          {canRegenerate && !streaming ? (
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={onRegenerate}
              className={cn(
                "h-7 gap-1.5 px-2 text-xs text-muted-foreground transition-opacity",
                "lg:opacity-0 lg:focus-visible:opacity-100 lg:group-hover/assistant:opacity-100",
              )}
            >
              <RefreshCw className="size-3" />
              Regenerate
            </Button>
          ) : null}
        </div>
      </div>
    </CitationMapProvider>
  );
}
