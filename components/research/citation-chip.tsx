"use client";

import { ExternalLink, Quote } from "lucide-react";
import Link from "next/link";
import {
  type AnchorHTMLAttributes,
  createContext,
  type ReactNode,
  useContext,
  useMemo,
} from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { Citation } from "@/lib/contracts/research";
import { formatDateShort } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * Per-assistant-message citation registry view. Each assistant message owns
 * its own map because citation ids are issued per chat request and restart
 * at 1 for the next turn.
 */
const CitationMapContext = createContext<Map<string, Citation> | null>(null);

export function CitationMapProvider({
  citations,
  children,
}: {
  citations: Citation[];
  children: ReactNode;
}) {
  const map = useMemo(
    () => new Map(citations.map((citation) => [citation.id, citation])),
    [citations],
  );
  return (
    <CitationMapContext.Provider value={map}>
      {children}
    </CitationMapContext.Provider>
  );
}

export function useCitation(id: string): Citation | undefined {
  return useContext(CitationMapContext)?.get(id);
}

function sourceDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "source";
  }
}

export function CitationChip({
  id,
  className,
}: {
  id: string;
  className?: string;
}) {
  const citation = useCitation(id);

  // Unknown marker: render the literal marker rather than a broken control.
  if (!citation) {
    return (
      <sup
        className={cn(
          "mx-0.5 font-mono text-[0.72em] font-semibold text-muted-foreground",
          className,
        )}
      >
        [{id}]
      </sup>
    );
  }

  return (
    <Popover>
      <PopoverTrigger
        type="button"
        aria-label={`View source ${id}: ${citation.title}`}
        className={cn(
          "mx-0.5 inline-flex h-[18px] min-w-[18px] cursor-pointer items-center justify-center rounded-full bg-primary/12 px-1 align-[1px] font-mono text-[10px] font-bold text-primary ring-1 ring-primary/20 transition-colors hover:bg-primary/22 focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        {id}
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-[min(20rem,calc(100vw-2rem))] gap-3 p-4"
      >
        <div className="space-y-1">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-primary">
            Source [{citation.id}] · {sourceDomain(citation.sourceUrl)}
          </p>
          <p className="font-display text-sm leading-5 font-bold text-foreground">
            {citation.title}
          </p>
          <p className="text-xs text-muted-foreground">
            {citation.organization}
            {citation.lastCheckedAt
              ? ` · checked ${formatDateShort(citation.lastCheckedAt)}`
              : ""}
          </p>
        </div>

        {citation.evidenceQuote ? (
          <figure className="rounded-xl border border-border bg-muted/50 p-2.5">
            <Quote className="mb-1 size-3.5 text-primary" aria-hidden />
            <blockquote className="line-clamp-5 text-xs leading-5 text-foreground/85">
              {citation.evidenceQuote}
            </blockquote>
          </figure>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/opportunities/${citation.slug}`}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-primary px-2.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/85"
          >
            Open opportunity
          </Link>
          <a
            href={citation.sourceUrl}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-xs font-semibold text-foreground transition-colors hover:bg-muted"
          >
            Official source
            <ExternalLink className="size-3" aria-hidden />
          </a>
        </div>
      </PopoverContent>
    </Popover>
  );
}

type MarkdownAnchorProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  node?: unknown;
};

/** Streamdown/react-markdown anchor override that resolves citation links. */
export function CitationAnchor({
  href,
  children,
  node: _node,
  ...rest
}: MarkdownAnchorProps) {
  const match =
    typeof href === "string"
      ? href.match(/^#opendoor-citation-(\d{1,3})$/)
      : null;
  if (match) {
    return <CitationChip id={match[1]} />;
  }

  const external = typeof href === "string" && /^https?:\/\//i.test(href);
  return (
    <a
      href={href}
      {...(external
        ? { target: "_blank", rel: "noopener noreferrer nofollow" }
        : {})}
      {...rest}
    >
      {children}
    </a>
  );
}
