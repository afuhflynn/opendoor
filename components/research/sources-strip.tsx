"use client";

import { ExternalLink, LibraryBig } from "lucide-react";
import Link from "next/link";
import type { Citation } from "@/lib/contracts/research";

function domain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "source";
  }
}

/** Compact numbered source list rendered under a grounded answer. */
export function SourcesStrip({ citations }: { citations: Citation[] }) {
  // Inline markers keep per-quote citations; the strip dedupes by URL so the
  // same official page is not repeated.
  const seenUrls = new Set<string>();
  const sources = citations.filter((citation) => {
    if (seenUrls.has(citation.sourceUrl)) return false;
    seenUrls.add(citation.sourceUrl);
    return true;
  });

  if (sources.length === 0) return null;

  return (
    <div className="rounded-2xl border border-border bg-muted/35 p-3">
      <p className="mb-2 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        <LibraryBig className="size-3.5 text-primary" aria-hidden />
        Stored sources · {sources.length}
      </p>
      <ol className="flex flex-col gap-1">
        {sources.map((citation) => (
          <li key={`${citation.id}-${citation.sourceUrl}`}>
            <Link
              href={`/opportunities/${citation.slug}`}
              className="group flex items-center gap-2 rounded-lg px-1.5 py-1 transition-colors hover:bg-background"
            >
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary/12 font-mono text-[10px] font-bold text-primary">
                {citation.id}
              </span>
              <span className="min-w-0 flex-1 truncate text-xs font-semibold text-foreground/85 group-hover:text-primary">
                {citation.title}
              </span>
              <span className="hidden shrink-0 text-[11px] text-muted-foreground sm:inline">
                {domain(citation.sourceUrl)}
              </span>
              <ExternalLink
                className="size-3 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
                aria-hidden
              />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
