import { SubmitUrlButton } from "@/components/opportunities/submit-url-dialog";

export const metadata = { title: "Opportunities · OpenDoor" };

export default function OpportunitiesPage() {
  return (
    <main className="grain min-h-screen bg-background px-6 py-10 md:px-10">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
              OpenDoor / Opportunities
            </p>
            <h1 className="font-display text-4xl tracking-tight md:text-5xl">
              Opportunity index
            </h1>
            <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
              Submit a public opportunity URL and OpenDoor reads the official
              page, extracts dates and requirements with evidence quotes, runs
              the deterministic eligibility engine, and publishes it to the
              index. Search, filters, and the full detail experience land in the
              next phase.
            </p>
          </div>
          <SubmitUrlButton className="shrink-0" />
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          {[
            {
              step: "01",
              title: "Paste a URL",
              body: "Any public scholarship, fellowship, grant, internship, hackathon, or competition page.",
            },
            {
              step: "02",
              title: "We research it",
              body: "Firecrawl reads the page; structured extraction captures facts and verbatim evidence.",
            },
            {
              step: "03",
              title: "Published with proof",
              body: "Verified records publish instantly; ambiguous pages go to a human review queue.",
            },
          ].map((item) => (
            <article
              key={item.step}
              className="rounded-lg border border-border bg-surface p-5"
            >
              <p className="font-mono text-[11px] tracking-[0.2em] text-primary">
                {item.step}
              </p>
              <h2 className="mt-2 font-display text-xl">{item.title}</h2>
              <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
                {item.body}
              </p>
            </article>
          ))}
        </section>

        <section className="flex flex-col items-start justify-between gap-4 rounded-lg border border-dashed border-border bg-surface/60 p-6 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="font-display text-xl">Have a link right now?</h2>
            <p className="text-sm text-muted-foreground">
              Watch the ingestion job move from queued to published in real time
              — usually under a minute.
            </p>
          </div>
          <SubmitUrlButton variant="outline" label="Submit URL" />
        </section>
      </div>
    </main>
  );
}
