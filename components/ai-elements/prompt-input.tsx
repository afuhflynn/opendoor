"use client";

import { ArrowUp, Square } from "lucide-react";
import { type RefObject, useId } from "react";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupTextarea,
} from "@/components/ui/input-group";
import { MAX_CHAT_CHARS } from "@/lib/contracts/copilot";

export function PromptInput({
  value,
  onChange,
  onSubmit,
  onStop,
  busy,
  disabled,
  textareaRef,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (value: string) => void;
  onStop?: () => void;
  busy?: boolean;
  disabled?: boolean;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
}) {
  const id = useId();
  function submit() {
    const text = value.trim();
    if (!text || busy || disabled) return;
    onSubmit(text);
  }
  return (
    <form
      data-slot="prompt-input"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label htmlFor={id} className="sr-only">
        Ask Research Copilot
      </label>
      <InputGroup className="rounded-xl bg-card has-disabled:[&:not(:has([popover]_:disabled))]:bg-card has-disabled:[&:not(:has([popover]_:disabled))]:opacity-100 dark:bg-card dark:has-disabled:[&:not(:has([popover]_:disabled))]:bg-card">
        <InputGroupTextarea
          id={id}
          ref={textareaRef}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={MAX_CHAT_CHARS}
          rows={2}
          placeholder="Ask about fellowships, deadlines, or eligibility…"
          disabled={disabled}
          className="max-h-40 min-h-14 px-3 pt-3 text-base sm:text-sm"
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <InputGroupAddon align="block-end" className="justify-between">
          <span className="font-mono text-[11px] text-foreground/80">
            {value.length > MAX_CHAT_CHARS - 500
              ? `${value.length} / ${MAX_CHAT_CHARS}`
              : "Answers cite stored sources"}
          </span>
          {busy ? (
            <InputGroupButton
              type="button"
              variant="outline"
              size="icon-sm"
              aria-label="Stop viewing response"
              title="Stop viewing response"
              onClick={onStop}
            >
              <Square />
            </InputGroupButton>
          ) : (
            <InputGroupButton
              type="submit"
              variant="default"
              size="icon-sm"
              aria-label="Send message"
              disabled={disabled || !value.trim()}
            >
              <ArrowUp />
            </InputGroupButton>
          )}
        </InputGroupAddon>
      </InputGroup>
    </form>
  );
}
