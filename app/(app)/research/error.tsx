"use client";

import { Button } from "@/components/ui/button";

export default function ResearchError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-6">
      <div role="alert" className="max-w-md text-center">
        <h1 className="font-display text-3xl">Research could not be loaded</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          Your saved conversations are unchanged. Try loading the page again.
        </p>
        {error.digest && (
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            Request {error.digest}
          </p>
        )}
        <Button type="button" className="mt-6" onClick={reset}>
          Try again
        </Button>
      </div>
    </main>
  );
}
