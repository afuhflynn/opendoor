"use client";

import { type Components, Streamdown } from "streamdown";
import { cn } from "@/lib/utils";

/**
 * Themed streaming Markdown renderer for OpenDoor.
 *
 * Wraps Streamdown (sanitized, GFM, code blocks) with the editorial
 * `.research-markdown` typography layer. Callers can extend the component
 * map — the Research Copilot uses this to turn `#opendoor-citation-n` links
 * into citation cards.
 */
export function Markdown({
  content,
  streaming = false,
  components,
  className,
}: {
  content: string;
  streaming?: boolean;
  components?: Components;
  className?: string;
}) {
  return (
    <div className={cn("research-markdown", className)}>
      <Streamdown
        mode={streaming ? "streaming" : "static"}
        parseIncompleteMarkdown
        components={components}
        className="bg-transparent"
      >
        {content}
      </Streamdown>
    </div>
  );
}
