import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grain relative min-h-screen bg-background px-6 py-8 md:px-10">
      <div className="mx-auto grid min-h-[calc(100vh-4rem)] w-full max-w-6xl gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-stretch">
        <section className="hidden flex-col justify-between border border-border/80 bg-surface/70 p-10 lg:flex">
          <div className="space-y-6">
            <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted-foreground">
              OpenDoor / Field Guide
            </p>
            <h1 className="max-w-xl font-display text-5xl leading-[0.95] tracking-tight text-foreground">
              Find opportunities that fit. Know why. Act before the deadline.
            </h1>
            <p className="max-w-lg text-base leading-7 text-muted-foreground">
              OpenDoor turns scattered opportunity pages into evidence-backed,
              eligibility-aware decisions for African students, graduates, and
              builders.
            </p>
          </div>
          <div className="grid gap-4 border-t border-border/80 pt-6 text-sm text-muted-foreground">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 font-mono text-[11px] text-primary">
                01
              </span>
              <p>
                Source-backed opportunity records with verification timestamps.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 font-mono text-[11px] text-primary">
                02
              </span>
              <p>
                Deterministic eligibility verdicts: eligible, potentially
                eligible, or not eligible.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <span className="mt-0.5 font-mono text-[11px] text-primary">
                03
              </span>
              <p>
                A 24-hour match drop after onboarding so you know when to come
                back.
              </p>
            </div>
          </div>
        </section>

        <section className="flex items-center justify-center">
          <div className="w-full max-w-md border border-border/80 bg-card/90 p-6 shadow-sm backdrop-blur-sm sm:p-8">
            {children}
          </div>
        </section>
      </div>
    </main>
  );
}
