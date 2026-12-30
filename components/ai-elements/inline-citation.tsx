"use client";

import { ExternalLink } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { type Citation, safeHttpUrl } from "@/lib/contracts/copilot";

export function InlineCitation({ citation }: { citation: Citation }) {
  const url = safeHttpUrl(citation.url);
  if (!url) return null;
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        data-slot="inline-citation"
        aria-label={`Source ${citation.id.slice(1)}: ${citation.title}`}
        className="mx-0.5 inline-flex min-w-5 items-center justify-center rounded border border-border bg-card px-1 align-baseline font-mono text-[11px] leading-5 text-secondary outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-ring"
      >
        {citation.id.slice(1)}
      </PopoverTrigger>
      <PopoverContent align="start" className="max-w-[calc(100vw-2rem)]">
        <p className="font-mono text-[11px] text-muted-foreground">
          {new URL(url).hostname}
          {citation.isDemo ? " · Demo record" : ""}
        </p>
        <p className="font-medium">{citation.title}</p>
        {citation.quote && (
          <blockquote className="border-l-2 border-border pl-2 text-xs leading-5 text-muted-foreground">
            {citation.quote}
          </blockquote>
        )}
        <div className="flex items-center justify-between gap-2 text-xs">
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-secondary underline underline-offset-4"
          >
            Open source <ExternalLink className="size-3" />
          </a>
          {citation.lastCheckedAt && (
            <span className="font-mono text-[11px] text-muted-foreground">
              {citation.lastCheckedAt.slice(0, 10)}
            </span>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
