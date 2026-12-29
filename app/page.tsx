import Link from "next/link";

const signals = [
  {
    label: "01 / Discover",
    title: "Opportunities, not noise",
    body: "Scholarships, fellowships, grants, internships, and more — gathered in one place.",
  },
  {
    label: "02 / Understand",
    title: "Eligibility, with receipts",
    body: "Every verdict shows the criteria, your match, and the source evidence behind it.",
  },
  {
    label: "03 / Act",
    title: "Deadlines you don’t miss",
    body: "Save, plan, and get reminded before the door closes.",
  },
];

export default function Home() {
  return (
    <main className="paper-grain min-h-screen">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-16 px-6 py-16 md:py-24">
        <header className="flex items-center justify-between gap-4 border-b border-border pb-6">
          <div className="flex items-baseline gap-3">
            <span className="font-display text-2xl tracking-tight">
              OpenDoor
            </span>
            <span className="hidden font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground sm:inline">
              Opportunity Intelligence
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/sign-in"
              className="text-sm text-muted-foreground transition-colors hover:text-foreground"
            >
              Sign in
            </Link>
            <Link
              href="/sign-up"
              className="inline-flex rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
            >
              Get started
            </Link>
          </div>
        </header>

        <section className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-end">
          <div className="space-y-6">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
              For students, graduates & builders across Africa
            </p>
            <h1 className="max-w-3xl font-display text-5xl leading-[0.95] tracking-tight text-balance sm:text-6xl md:text-7xl">
              Find the doors that are actually open to you.
            </h1>
            <p className="max-w-xl text-lg leading-8 text-muted-foreground">
              OpenDoor discovers real opportunities, explains your eligibility
              with evidence from the source, and helps you act before the
              deadline.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/sign-up"
                className="inline-flex rounded-md bg-primary px-5 py-3 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
              >
                Build your profile
              </Link>
              <Link
                href="/opportunities"
                className="inline-flex rounded-md border border-border bg-card px-5 py-3 text-sm font-medium text-foreground transition-colors hover:bg-accent"
              >
                Browse opportunities
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <p className="font-mono text-xs uppercase tracking-[0.18em] text-muted-foreground">
                Eligibility receipt
              </p>
              <span className="rounded-full bg-eligible/15 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-eligible">
                Eligible
              </span>
            </div>
            <div className="space-y-4 pt-5">
              <div>
                <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
                  Sample opportunity
                </p>
                <h2 className="mt-2 font-display text-2xl leading-tight tracking-tight">
                  Global Innovation Fellowship
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Future Builders Foundation · Fully funded · Closes in 12 days
                </p>
              </div>
              <ul className="space-y-3 text-sm">
                <li className="flex items-start justify-between gap-4 border-t border-border pt-3">
                  <span className="text-muted-foreground">Nationality</span>
                  <span className="font-medium text-eligible">
                    Cameroon accepted
                  </span>
                </li>
                <li className="flex items-start justify-between gap-4 border-t border-border pt-3">
                  <span className="text-muted-foreground">Education</span>
                  <span className="font-medium text-eligible">
                    Undergraduate meets requirement
                  </span>
                </li>
                <li className="flex items-start justify-between gap-4 border-t border-border pt-3">
                  <span className="text-muted-foreground">Experience</span>
                  <span className="font-medium text-potentially-eligible">
                    Verify on source
                  </span>
                </li>
              </ul>
              <p className="border-t border-border pt-4 font-mono text-[11px] leading-5 text-muted-foreground">
                Source: example.org · Last verified: not yet connected
              </p>
            </div>
          </div>
        </section>

        <section className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border md:grid-cols-3">
          {signals.map((item) => (
            <article key={item.label} className="bg-card p-6">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                {item.label}
              </p>
              <h2 className="mt-4 font-display text-2xl tracking-tight">
                {item.title}
              </h2>
              <p className="mt-3 leading-7 text-muted-foreground">
                {item.body}
              </p>
            </article>
          ))}
        </section>
      </div>
    </main>
  );
}
