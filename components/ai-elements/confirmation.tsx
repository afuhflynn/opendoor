"use client";

import { Check, ShieldCheck, X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function Confirmation({
  title,
  state,
  children,
  onApprove,
  onDeny,
  disabled,
}: {
  title: string;
  state:
    | "requested"
    | "approved"
    | "awaiting-decisions"
    | "denied"
    | "done"
    | "error";
  children?: ReactNode;
  onApprove?: () => void;
  onDeny?: () => void;
  disabled?: boolean;
}) {
  return (
    <section
      data-slot="confirmation"
      aria-label={title}
      className="max-w-[68ch] rounded-xl border border-border bg-card p-4"
    >
      <div className="flex items-start gap-2">
        <ShieldCheck
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-primary"
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg leading-snug">{title}</h3>
          {children && (
            <div className="mt-1 text-sm leading-6 text-muted-foreground [overflow-wrap:anywhere]">
              {children}
            </div>
          )}
        </div>
      </div>
      {state === "requested" && onApprove && onDeny ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button
            type="button"
            size="lg"
            onClick={onApprove}
            disabled={disabled}
          >
            <Check />
            Approve
          </Button>
          <Button
            type="button"
            size="lg"
            variant="outline"
            onClick={onDeny}
            disabled={disabled}
          >
            <X />
            Decline
          </Button>
        </div>
      ) : (
        <output className="mt-2 block font-mono text-xs text-muted-foreground">
          {state === "done"
            ? "Completed"
            : state === "denied"
              ? "Declined — nothing was changed"
              : state === "error"
                ? "Could not complete this action"
                : state === "awaiting-decisions"
                  ? "Approved — waiting for your other decisions. Nothing has been applied yet."
                  : state === "approved"
                    ? "Approved — applying change"
                    : "No longer available"}
        </output>
      )}
    </section>
  );
}
