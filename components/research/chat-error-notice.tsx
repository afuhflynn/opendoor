"use client";

import { AlertTriangle, RefreshCw, RotateCcw, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ChatErrorView } from "./chat-error";

/** Inline, actionable error card pinned above the composer. */
export function ChatErrorNotice({
  view,
  busy,
  onRetry,
  onDismiss,
  onStartNew,
}: {
  view: ChatErrorView;
  busy: boolean;
  onRetry: () => void;
  onDismiss: () => void;
  onStartNew: () => void;
}) {
  return (
    <div
      role="alert"
      className="mx-3 mb-1 shrink-0 rounded-2xl border border-destructive/35 bg-destructive/[0.07] p-3.5 sm:mx-4"
    >
      <div className="flex items-start gap-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-destructive/12 text-destructive">
          <AlertTriangle className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-foreground">{view.title}</p>
          <p className="mt-0.5 text-[13px] leading-5 text-muted-foreground">
            {view.message}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {view.threadMissing ? (
              <Button
                type="button"
                size="sm"
                className="h-8 rounded-lg"
                onClick={onStartNew}
              >
                <RotateCcw className="size-3.5" />
                Start a new thread
              </Button>
            ) : view.retryable ? (
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-8 rounded-lg"
                disabled={busy}
                onClick={onRetry}
              >
                <RefreshCw className="size-3.5" />
                Retry response
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-8 rounded-lg"
              onClick={onDismiss}
            >
              Dismiss
            </Button>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss error"
          className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}
