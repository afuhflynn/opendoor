import { ReviewQueue } from "@/components/review/review-queue";

export const metadata = { title: "Review queue · OpenDoor" };

export default function ReviewPage() {
  return (
    <main className="grain min-h-screen bg-background px-6 py-10 md:px-10">
      <div className="mx-auto max-w-4xl space-y-8">
        <header className="space-y-3 border-b border-border pb-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
            OpenDoor / Review
          </p>
          <h1 className="font-display text-4xl tracking-tight md:text-5xl">
            Ingestion review queue
          </h1>
          <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
            Opportunities the extraction pipeline could not verify automatically
            — missing evidence, unclear deadlines, or ambiguous eligibility —
            land here. Approve to publish and trigger eligibility assessments,
            or archive.
          </p>
        </header>
        <ReviewQueue />
      </div>
    </main>
  );
}
