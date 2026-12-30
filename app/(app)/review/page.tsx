import { ReviewQueue } from "@/components/review/review-queue";
import { requireOnboarded } from "@/lib/auth/guards";

export const metadata = { title: "Review queue · OpenDoor" };

export default async function ReviewPage() {
  await requireOnboarded("/review");

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8">
      <header className="space-y-3 border-b border-border pb-8">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
          OpenDoor / Review
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight md:text-5xl">
          Ingestion review queue
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Opportunities the extraction pipeline could not verify automatically —
          missing evidence, unclear deadlines, or ambiguous eligibility — land
          here. Approve to publish and trigger eligibility assessments, or
          archive.
        </p>
      </header>
      <ReviewQueue />
    </div>
  );
}
