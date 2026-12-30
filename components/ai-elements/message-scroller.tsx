"use client";

import { ArrowDown } from "lucide-react";
import { type ComponentProps, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function MessageScroller({
  children,
  className,
  contentKey,
  ...props
}: ComponentProps<"div"> & { contentKey?: unknown }) {
  const ref = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  const [showJump, setShowJump] = useState(false);

  // Follow changes in streaming content only while the reader is at the bottom.
  // biome-ignore lint/correctness/useExhaustiveDependencies: contentKey signals new streamed content
  useEffect(() => {
    const el = ref.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [contentKey]);

  function jump() {
    const el = ref.current;
    if (!el) return;
    following.current = true;
    setShowJump(false);
    el.scrollTo({
      top: el.scrollHeight,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    });
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={ref}
        data-slot="message-scroller"
        role="log"
        aria-label="Research conversation"
        aria-live="polite"
        aria-relevant="additions"
        onScroll={(event) => {
          const el = event.currentTarget;
          const nearBottom =
            el.scrollHeight - el.scrollTop - el.clientHeight < 80;
          following.current = nearBottom;
          setShowJump(!nearBottom);
        }}
        className={cn(
          "h-full overflow-y-auto overscroll-contain px-4 py-6 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:px-6",
          className,
        )}
        {...props}
      >
        {children}
      </div>
      {showJump && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={jump}
          className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full shadow-sm"
        >
          <ArrowDown />
          Jump to latest
        </Button>
      )}
    </div>
  );
}
