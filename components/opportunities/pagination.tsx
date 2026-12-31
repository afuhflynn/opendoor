"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type PageItem = { key: string; page: number | "ellipsis" };

function pageWindow(page: number, totalPages: number): PageItem[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => ({
      key: `page-${i + 1}`,
      page: i + 1,
    }));
  }
  const pages: PageItem[] = [{ key: "page-1", page: 1 }];
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  if (start > 2) pages.push({ key: "ellipsis-start", page: "ellipsis" });
  for (let p = start; p <= end; p += 1) {
    pages.push({ key: `page-${p}`, page: p });
  }
  if (end < totalPages - 1) {
    pages.push({ key: "ellipsis-end", page: "ellipsis" });
  }
  pages.push({ key: `page-${totalPages}`, page: totalPages });
  return pages;
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  const pages = pageWindow(page, totalPages);

  return (
    <nav
      className="flex flex-wrap items-center justify-center gap-1.5 pt-2"
      aria-label="Pagination"
    >
      <Button
        variant="outline"
        size="icon-sm"
        className="rounded-lg"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        aria-label="Previous page"
      >
        <ChevronLeft className="size-4" />
      </Button>
      {pages.map((item) =>
        item.page === "ellipsis" ? (
          <span
            key={item.key}
            className="px-1.5 text-sm text-muted-foreground"
            aria-hidden
          >
            …
          </span>
        ) : (
          <button
            key={item.key}
            type="button"
            onClick={() => onChange(item.page as number)}
            aria-current={item.page === page ? "page" : undefined}
            className={cn(
              "grid size-9 place-items-center rounded-xl text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
              item.page === page
                ? "bg-primary text-primary-foreground shadow-soft"
                : "border border-border bg-card text-foreground/75 hover:bg-muted",
            )}
          >
            {item.page}
          </button>
        ),
      )}
      <Button
        variant="outline"
        size="icon-sm"
        className="rounded-lg"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        aria-label="Next page"
      >
        <ChevronRight className="size-4" />
      </Button>
    </nav>
  );
}
