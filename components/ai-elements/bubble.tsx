import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Bubble({
  variant = "plain",
  className,
  ...props
}: ComponentProps<"div"> & { variant?: "plain" | "user" }) {
  return (
    <div
      data-slot="bubble"
      className={cn(
        "max-w-[68ch] text-[15px] leading-7 [overflow-wrap:anywhere]",
        variant === "user"
          ? "whitespace-pre-wrap rounded-2xl rounded-br-sm bg-secondary px-4 py-2.5 text-secondary-foreground"
          : "text-foreground",
        className,
      )}
      {...props}
    />
  );
}
