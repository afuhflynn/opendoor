export const metadata = { title: "Opportunities" };

export default function OpportunitiesPage() {
  return (
    <main className="grain min-h-screen bg-background px-6 py-10 md:px-10">
      <div className="mx-auto max-w-5xl space-y-4">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
          OpenDoor / Opportunities
        </p>
        <h1 className="font-display text-4xl tracking-tight">
          Opportunity index
        </h1>
        <p className="text-sm leading-6 text-muted-foreground">
          Discovery, filters, eligibility verdicts, and evidence-backed
          opportunity pages land in P4.
        </p>
      </div>
    </main>
  );
}
