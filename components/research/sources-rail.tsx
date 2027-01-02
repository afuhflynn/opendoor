"use client";

import type { UIMessage } from "ai";
import { ExternalLink, LibraryBig, X } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { collectCitations } from "@/lib/ai/citations";
import type { Citation } from "@/lib/contracts/research";

function domain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "source";
  }
}

/**
 * Thread-wide deduplicated source rail (wide screens). Per-message source
 * strips already cover smaller layouts; this gives researchers a persistent
 * index of every stored source cited in the thread.
 */
export function SourcesRail({
  messages,
  onClose,
}: {
  messages: UIMessage[];
  onClose?: () => void;
}) {
  const sources = useMemo(() => {
    const byUrl = new Map<string, Citation>();
    for (const message of messages) {
      for (const citation of collectCitations(message)) {
        if (!byUrl.has(citation.sourceUrl))
          byUrl.set(citation.sourceUrl, citation);
      }
    }
    return Array.from(byUrl.values());
  }, [messages]);

  return (
    <aside className="flex min-h-0 flex-col rounded-3xl border border-border bg-card shadow-soft">
      <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3.5">
        <p className="flex items-center gap-2 font-mono text-[10.5px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          <LibraryBig className="size-4 text-primary" aria-hidden />
          Thread sources
          <span className="rounded-full bg-muted px-1.5 py-px text-[10px] text-foreground">
            {sources.length}
          </span>
        </p>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Hide sources panel"
            className="grid size-7 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        ) : null}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2.5">
        {sources.length === 0 ? (
          <p className="px-2 py-6 text-center text-xs leading-5 text-muted-foreground">
            Sources cited by the Copilot will collect here. Ask about a specific
            opportunity to see its verified evidence.
          </p>
        ) : (
          <ol className="flex flex-col gap-1">
            {sources.map((citation, index) => (
              <li key={`${citation.id}-${citation.sourceUrl}`}>
                <Link
                  href={`/opportunities/${citation.slug}`}
                  className="group flex flex-col gap-0.5 rounded-xl px-2.5 py-2 transition-colors hover:bg-muted/70"
                >
                  <span className="flex items-center gap-2">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/12 font-mono text-[10px] font-bold text-primary">
                      {index + 1}
                    </span>
                    <span className="line-clamp-2 text-[13px] leading-4.5 font-semibold text-foreground group-hover:text-primary">
                      {citation.title}
                    </span>
                  </span>
                  <span className="flex items-center gap-1 pl-7 text-[11px] text-muted-foreground">
                    <span className="truncate">{citation.organization}</span>
                    <span aria-hidden>·</span>
                    <span className="inline-flex shrink-0 items-center gap-0.5">
                      {domain(citation.sourceUrl)}
                      <ExternalLink className="size-2.5" aria-hidden />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </div>
    </aside>
  );
}
