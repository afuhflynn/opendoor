"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatTimeRemaining } from "@/lib/time";

export function MatchDropCard({
  firstMatchDropAt,
  onboardingCompletedAt,
}: {
  firstMatchDropAt?: number | null;
  onboardingCompletedAt?: number | null;
}) {
  const [now, setNow] = useState(() => Date.now());
  const [dismissed, setDismissed] = useState(false);
  const storageKey = firstMatchDropAt
    ? `opendoor:match-drop-dismissed:${firstMatchDropAt}`
    : null;

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!storageKey) {
      setDismissed(false);
      return;
    }
    try {
      setDismissed(window.localStorage.getItem(storageKey) === "1");
    } catch {
      setDismissed(false);
    }
  }, [storageKey]);

  const remainingMs = useMemo(() => {
    if (!firstMatchDropAt) return null;
    return firstMatchDropAt - now;
  }, [firstMatchDropAt, now]);

  if (!onboardingCompletedAt) {
    return (
      <Card className="border-border/80">
        <CardHeader>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Match drop
          </p>
          <CardTitle className="font-display text-2xl">
            Complete your profile
          </CardTitle>
          <CardDescription>
            Finish onboarding to schedule your first 24-hour match drop.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Link
            href="/onboarding"
            className="inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary/90"
          >
            Start onboarding
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (dismissed) return null;

  const ready = remainingMs !== null && remainingMs <= 0;

  function dismiss() {
    if (storageKey) {
      try {
        window.localStorage.setItem(storageKey, "1");
      } catch {
        // Storage unavailable (private mode); still dismiss for this view.
      }
    }
    setDismissed(true);
  }

  return (
    <Card className="border-border/80">
      <CardHeader>
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Match drop
        </p>
        <CardTitle className="font-display text-2xl">
          {ready
            ? "Your match drop is ready"
            : "Your first match drop is scheduled"}
        </CardTitle>
        <CardDescription>
          {ready
            ? "We’ve prepared your first set of profile-matched opportunities."
            : "We’re evaluating opportunities against your profile and preparing eligibility receipts."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="border border-border/70 bg-muted/20 p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
            {ready ? "Status" : "Time remaining"}
          </p>
          <p className="mt-2 text-lg font-medium text-foreground">
            {remainingMs === null
              ? "Scheduled"
              : formatTimeRemaining(remainingMs)}
          </p>
          {firstMatchDropAt ? (
            <p className="mt-1 text-xs text-muted-foreground">
              {new Date(firstMatchDropAt).toLocaleString()}
            </p>
          ) : null}
        </div>
        <p className="text-sm leading-6 text-muted-foreground">
          {ready
            ? "Browse opportunities now. Personalized ranking and notifications land in the next phases."
            : "You can browse and save opportunities now while we prepare your match drop."}
        </p>
        {ready ? (
          <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-3">
            <Link
              href="/opportunities"
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Browse opportunities
            </Link>
            <button
              type="button"
              onClick={dismiss}
              className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
            >
              <X className="size-3.5" />
              Dismiss
            </button>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
