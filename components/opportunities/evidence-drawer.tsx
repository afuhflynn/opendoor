"use client";

import { useQuery } from "convex/react";
import { ExternalLink, Quote, Search } from "lucide-react";
import { useState } from "react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export function EvidenceDrawer({
  open,
  onOpenChange,
  field,
  onFieldChange,
  opportunity,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  field: string | null;
  onFieldChange: (field: string | null) => void;
  opportunity: Doc<"opportunities">;
}) {
  const [q, setQ] = useState("");
  const source = useQuery(api.sources.getByOpportunity, {
    opportunityId: opportunity._id,
  });

  const rows = source?.[0];
  const evidence = (rows?.evidence ?? []).filter((item) => {
    if (!q.trim()) return true;
    const needle = q.toLowerCase();
    return (
      item.field.toLowerCase().includes(needle) ||
      item.quote.toLowerCase().includes(needle) ||
      item.value.toLowerCase().includes(needle)
    );
  });
  const grouped = useFieldGroups(evidence);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="w-[min(420px,88vw)] gap-0 overflow-hidden p-0"
      >
        <SheetTitle>Evidence &amp; verification</SheetTitle>
        <SheetDescription>
          Verbatim quotes pulled from the official source page. Every
          eligibility, date, and funding claim on OpenDoor ties back here.
        </SheetDescription>

        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <Search
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search quotes…"
            aria-label="Search evidence quotes"
            className="flex-1 border-0 bg-transparent pl-2 text-sm outline-none focus:ring-0"
          />
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          {source === undefined ? (
            <div className="p-6 text-center text-muted-foreground">
              Loading source record…
            </div>
          ) : !rows || rows.evidence.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <Quote className="mx-auto size-8 opacity-30" />
              <p className="mt-3">
                No evidence quotes recorded for this record.
              </p>
            </div>
          ) : evidence.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <Quote className="mx-auto size-8 opacity-30" />
              <p className="mt-3">No quotes match “{q.trim()}”.</p>
            </div>
          ) : (
            <>
              <p className="mx-auto mt-4 mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {evidence.length} evidence quote
                {evidence.length === 1 ? "" : "s"}
                {q.trim() ? ` matching “${q.trim()}”` : ""}
              </p>
              <div className="space-y-2">
                {grouped.map((group) => (
                  <section
                    key={group.field}
                    className={cn(
                      "rounded-xl border border-border/60 bg-muted/30 p-3",
                      field === group.field && "border-primary/40 bg-primary/5",
                    )}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onFieldChange(
                            field === group.field ? null : group.field,
                          )
                        }
                        className="flex items-center gap-2 text-sm font-semibold text-foreground"
                      >
                        <Quote className="size-3.5 shrink-0 text-muted-foreground" />
                        {group.field}
                      </button>
                      <span className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                        {group.count} quote{group.count === 1 ? "" : "s"}
                      </span>
                    </div>
                    {group.items.map((item) => (
                      <div
                        key={item.quote}
                        className="border-l-2 border-l-border pl-3 pt-1 pb-2 last:pb-0"
                      >
                        <p className="leading-6 text-sm">{item.quote}</p>
                        <p className="mt-1 flex items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-muted-foreground">
                          <span className="mr-1">Source</span>
                          <a
                            href={item.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-primary transition-colors"
                          >
                            {item.sourceUrl
                              ? new URL(item.sourceUrl).hostname
                              : item.field}
                            <ExternalLink className="size-3" />
                          </a>
                        </p>
                      </div>
                    ))}
                  </section>
                ))}
              </div>
              <div className="mt-5 border-t border-border/40 pt-4">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  Captured
                </p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  {formatDateTime(rows.capturedAt)}
                </p>
                {rows.lastCheckedAt && (
                  <>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground mt-2">
                      Last checked
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {formatDateTime(rows.lastCheckedAt)}
                    </p>
                  </>
                )}
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground mt-2">
                  Status
                </p>
                <span className="mt-0.5 inline-flex items-center gap-1 rounded-lg border border-border px-2 py-0.5 text-[10px] font-bold text-muted-foreground">
                  {rows.verificationStatus.replace(/_/g, " ")}
                </span>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

function useFieldGroups(
  evidence: {
    field: string;
    value: string;
    quote: string;
    sourceUrl: string;
  }[],
) {
  const map = new Map<
    string,
    { field: string; count: number; items: typeof evidence }
  >();
  for (const item of evidence) {
    const existing = map.get(item.field);
    if (existing) {
      existing.items.push(item);
      existing.count += 1;
    } else {
      map.set(item.field, { field: item.field, count: 1, items: [item] });
    }
  }
  return Array.from(map.values());
}
