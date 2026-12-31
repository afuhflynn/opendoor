"use client";

import { useMutation } from "convex/react";
import { Bookmark, BookmarkCheck, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { cn } from "@/lib/utils";

export function SaveButton({
  opportunityId,
  saved,
  variant = "icon",
  className,
  label,
}: {
  opportunityId: Id<"opportunities">;
  saved?: boolean;
  variant?: "icon" | "full";
  className?: string;
  label?: string;
}) {
  const toggle = useMutation(api.saved.toggle);
  const [pending, setPending] = useState(false);
  const isSaved = Boolean(saved);

  async function handleToggle(event?: React.MouseEvent) {
    event?.preventDefault();
    event?.stopPropagation();
    if (pending) return;
    setPending(true);
    try {
      const result = await toggle({ opportunityId });
      toast.success(result.saved ? "Saved to your list" : "Removed from saved");
    } catch {
      toast.error("Could not update your saved list. Try again.");
    } finally {
      setPending(false);
    }
  }

  if (variant === "full") {
    return (
      <Button
        type="button"
        variant={isSaved ? "secondary" : "outline"}
        onClick={handleToggle}
        disabled={pending}
        aria-pressed={isSaved}
        className={cn("rounded-xl", className)}
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : isSaved ? (
          <BookmarkCheck className="size-4 text-primary" />
        ) : (
          <Bookmark className="size-4" />
        )}
        {label ?? (isSaved ? "Saved" : "Save")}
      </Button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={pending}
      aria-pressed={isSaved}
      aria-label={isSaved ? "Remove from saved" : "Save opportunity"}
      title={isSaved ? "Remove from saved" : "Save opportunity"}
      className={cn(
        "relative z-20 grid size-9 shrink-0 place-items-center rounded-full border border-border bg-card/90 text-muted-foreground shadow-soft backdrop-blur transition-all duration-150 hover:border-primary/40 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60 disabled:opacity-60",
        isSaved && "border-primary/40 bg-primary/10 text-primary",
        className,
      )}
    >
      {pending ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Bookmark className={cn("size-[18px]", isSaved && "fill-current")} />
      )}
    </button>
  );
}
