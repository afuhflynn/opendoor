"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function TagPicker({
  id,
  label,
  values,
  onChange,
  suggestions = [],
  placeholder,
  helper,
  max = 30,
}: {
  id: string;
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  suggestions?: readonly string[];
  placeholder?: string;
  helper?: string;
  max?: number;
}) {
  const [input, setInput] = useState("");
  const lowerValues = new Set(values.map((value) => value.toLowerCase()));

  function add(raw: string) {
    const candidate = raw.trim();
    if (!candidate || values.length >= max) {
      setInput("");
      return;
    }
    if (!lowerValues.has(candidate.toLowerCase())) {
      onChange([...values, candidate]);
    }
    setInput("");
  }

  function remove(value: string) {
    onChange(values.filter((item) => item !== value));
  }

  function toggleSuggestion(suggestion: string) {
    const existing = values.find(
      (value) => value.toLowerCase() === suggestion.toLowerCase(),
    );
    if (existing) {
      remove(existing);
    } else {
      add(suggestion);
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      add(input);
      return;
    }
    if (event.key === "Backspace" && !input && values.length > 0) {
      onChange(values.slice(0, -1));
    }
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <div
        className={cn(
          "flex min-h-9 w-full flex-wrap items-center gap-1.5 rounded-md border border-input bg-transparent px-2 py-1.5 text-sm shadow-xs transition-colors",
          "focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50",
        )}
      >
        {values.map((value) => (
          <span
            key={value}
            className="inline-flex items-center gap-1 rounded-sm bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
          >
            {value}
            <button
              type="button"
              onClick={() => remove(value)}
              aria-label={`Remove ${value}`}
              className="text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <input
          id={id}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (input.trim()) add(input);
          }}
          placeholder={values.length === 0 ? placeholder : "Add another…"}
          className="min-w-[120px] flex-1 bg-transparent px-1 py-0.5 text-sm outline-none placeholder:text-muted-foreground"
        />
      </div>
      {helper ? (
        <p className="text-xs text-muted-foreground">{helper}</p>
      ) : null}
      {suggestions.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {suggestions.map((suggestion) => {
            const active = lowerValues.has(suggestion.toLowerCase());
            return (
              <button
                key={suggestion}
                type="button"
                aria-pressed={active}
                onClick={() => toggleSuggestion(suggestion)}
                className={cn(
                  "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border/80 bg-background text-muted-foreground hover:border-primary/50 hover:text-foreground",
                )}
              >
                {active ? "✓ " : "+ "}
                {suggestion}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
