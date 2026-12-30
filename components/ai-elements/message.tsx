"use client";

import { BookOpen } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Message({
  from,
  className,
  children,
  ...props
}: ComponentProps<"article"> & { from: "user" | "assistant" | "system" }) {
  return (
    <article
      data-slot="message"
      aria-label={from === "user" ? "You" : "Research Copilot"}
      className={cn(
        "flex w-full min-w-0 gap-3",
        from === "user" ? "justify-end" : "justify-start",
        className,
      )}
      {...props}
    >
      {from !== "user" && (
        <div
          aria-hidden="true"
          className="mt-0.5 hidden size-8 shrink-0 items-center justify-center rounded-t-full border border-border bg-card text-secondary sm:flex"
        >
          <BookOpen className="size-4" />
        </div>
      )}
      {children}
    </article>
  );
}

export function MessageContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="message-content"
      className={cn("flex min-w-0 max-w-full flex-1 flex-col gap-3", className)}
      {...props}
    />
  );
}
