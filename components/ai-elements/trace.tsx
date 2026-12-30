"use client";

import { Check, ChevronRight, CircleAlert, LoaderCircle } from "lucide-react";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Trace({
  count,
  running,
  children,
  className,
  ...props
}: ComponentProps<"details"> & { count: number; running?: boolean }) {
  return (
    <details
      data-slot="trace"
      className={cn(
        "group max-w-[68ch] rounded-lg border border-border bg-card/70 text-sm",
        className,
      )}
      {...props}
    >
      <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg px-3 py-2 font-mono text-xs text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ChevronRight className="size-3.5 transition-transform group-open:rotate-90 motion-reduce:transition-none" />
        {running && (
          <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" />
        )}
        {running ? "Researching" : "Research steps"} · {count}
      </summary>
      <ol className="ml-5 space-y-3 border-l border-border px-4 pt-2 pb-3">
        {children}
      </ol>
    </details>
  );
}

export function TraceStep({
  status,
  label,
  children,
}: {
  status: "running" | "done" | "error" | "pending";
  label: ReactNode;
  children?: ReactNode;
}) {
  const Icon =
    status === "running"
      ? LoaderCircle
      : status === "error"
        ? CircleAlert
        : status === "pending"
          ? ChevronRight
          : Check;
  return (
    <li className="flex gap-2">
      <Icon
        aria-hidden="true"
        className={cn(
          "mt-0.5 size-4 shrink-0",
          status === "error" ? "text-destructive" : "text-muted-foreground",
          status === "running" && "animate-spin motion-reduce:animate-none",
        )}
      />
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <div>{label}</div>
        {children && (
          <div className="mt-1 text-xs leading-5 text-muted-foreground">
            {children}
          </div>
        )}
      </div>
    </li>
  );
}
