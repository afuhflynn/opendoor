import { AlertTriangle, type LucideIcon, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function EmptyState({
  icon: Icon = SearchX,
  title,
  body,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
        <Icon className="size-7" />
      </span>
      <h3 className="mt-5 font-display text-xl font-bold tracking-tight">
        {title}
      </h3>
      {body ? (
        <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          {body}
        </p>
      ) : null}
      {action ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  body = "We could not load this content. Please try again.",
  onRetry,
}: {
  title?: string;
  body?: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-3xl border border-not-eligible/25 bg-not-eligible/5 px-6 py-14 text-center"
    >
      <span className="grid size-14 place-items-center rounded-2xl bg-not-eligible/10 text-not-eligible">
        <AlertTriangle className="size-7" />
      </span>
      <h3 className="mt-5 font-display text-xl font-bold tracking-tight">
        {title}
      </h3>
      <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        {body}
      </p>
      {onRetry ? (
        <Button variant="outline" className="mt-6 rounded-xl" onClick={onRetry}>
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function OpportunityListSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <section
      className="space-y-3"
      aria-label="Loading opportunities"
      aria-live="polite"
      aria-busy={true}
    >
      {Array.from({ length: rows }).map((_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
        <Skeleton key={index} className="h-28 w-full rounded-2xl" />
      ))}
    </section>
  );
}

export function OpportunityGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <section
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
      aria-label="Loading opportunities"
      aria-live="polite"
      aria-busy={true}
    >
      {Array.from({ length: count }).map((_, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholder list
        <Skeleton key={index} className="h-[19rem] w-full rounded-2xl" />
      ))}
    </section>
  );
}
