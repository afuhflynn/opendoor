"use client";

import { ArrowUp, Square } from "lucide-react";
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { Button } from "@/components/ui/button";
import { SUGGESTED_PROMPTS } from "@/lib/ai/suggestions";
import { CHAT_MAX_MESSAGE_CHARS } from "@/lib/contracts/research";
import { cn } from "@/lib/utils";

export type ComposerStatus = "ready" | "submitted" | "streaming" | "error";

/** Starter prompt chips shared by the empty state and composer row. */
export function PromptSuggestions({
  onSelect,
  disabled = false,
  variant = "row",
  className,
}: {
  onSelect: (prompt: string) => void;
  disabled?: boolean;
  variant?: "row" | "grid";
  className?: string;
}) {
  if (variant === "grid") {
    return (
      <div className={cn("grid gap-2 sm:grid-cols-1", className)}>
        {SUGGESTED_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(prompt)}
            className="group rounded-2xl border border-border bg-card px-4 py-3 text-left text-sm font-medium text-foreground/85 shadow-soft transition-all hover:-translate-y-px hover:border-primary/45 hover:text-foreground hover:shadow-float focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          >
            <span className="mr-2 font-mono text-[10px] font-bold text-primary">
              →
            </span>
            {prompt}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className,
      )}
    >
      {SUGGESTED_PROMPTS.map((prompt) => (
        <button
          key={prompt}
          type="button"
          disabled={disabled}
          onClick={() => onSelect(prompt)}
          className="shrink-0 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/8 hover:text-foreground disabled:opacity-50"
        >
          {prompt}
        </button>
      ))}
    </div>
  );
}

export function PromptComposer({
  onSend,
  onStop,
  status,
  disabled = false,
  autoFocus = false,
  placeholder = "Ask about fellowships, deadlines, eligibility…",
}: {
  // Returning `false` (or a promise resolving to false) keeps the draft,
  // e.g. when the parent fails to create a thread.
  onSend: (text: string) => unknown;
  onStop: () => void;
  status: ComposerStatus;
  disabled?: boolean;
  autoFocus?: boolean;
  placeholder?: string;
}) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const busy = status === "submitted" || status === "streaming";
  const trimmed = value.trim();
  const canSend = trimmed.length > 0 && !busy && !disabled;
  const overLimit = value.length > CHAT_MAX_MESSAGE_CHARS;

  useEffect(() => {
    if (!autoFocus) return;
    const frame = requestAnimationFrame(() => textareaRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [autoFocus]);

  // Auto-grow the textarea up to a comfortable max height. The effect reads
  // scrollHeight after the value-driven DOM update, so `value` must be a dep
  // even though it is not referenced inside the effect body.
  // biome-ignore lint/correctness/useExhaustiveDependencies: recompute after every value change
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [value]);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!canSend || overLimit) return;
    const text = trimmed;
    // Optimistically clear only if the caller accepts the message. Callers
    // returning false (e.g. failed thread creation) keep the draft.
    const result = await onSend(text);
    if (result !== false) {
      setValue("");
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      void submit();
    }
  };

  return (
    <form onSubmit={(event) => void submit(event)} className="space-y-2">
      <div
        className={cn(
          "rounded-2xl border border-input bg-card shadow-soft transition-shadow",
          "focus-within:border-primary/55 focus-within:ring-3 focus-within:ring-primary/15",
          disabled && "opacity-60",
        )}
      >
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          maxLength={CHAT_MAX_MESSAGE_CHARS}
          placeholder={placeholder}
          aria-label="Message the Research Copilot"
          disabled={disabled}
          className="block max-h-[168px] w-full resize-none rounded-2xl bg-transparent px-3.5 pt-3 text-[15px] leading-6 outline-none placeholder:text-muted-foreground/80 disabled:cursor-not-allowed"
        />
        <div className="flex items-center justify-between gap-2 px-2.5 pb-2">
          <p
            className={cn(
              "font-mono text-[10px] tabular-nums",
              overLimit ? "text-destructive" : "text-muted-foreground/70",
            )}
          >
            {value.length > CHAT_MAX_MESSAGE_CHARS - 800
              ? `${value.length}/${CHAT_MAX_MESSAGE_CHARS}`
              : "Enter to send · Shift+Enter for a new line"}
          </p>
          {busy ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 rounded-xl px-3"
              onClick={onStop}
            >
              <Square className="size-3 fill-current" />
              Stop
            </Button>
          ) : (
            <Button
              type="submit"
              size="icon-sm"
              className="size-8 rounded-xl"
              disabled={!canSend || overLimit}
              aria-label="Send message"
            >
              <ArrowUp className="size-4" />
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
