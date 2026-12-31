import { WatchView } from "@/components/watch/watch-view";

export const metadata = { title: "Watch" };

export default function WatchPage() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pt-5 pb-24 sm:px-6 md:px-8 lg:pt-8">
      <header className="mb-6 space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
          OpenDoor / Watch
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">
          Opportunity Watch
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          OpenDoor re-checks the official sources you watch and records what
          changed — deadlines, eligibility, funding, and application links.
        </p>
      </header>
      <WatchView />
    </div>
  );
}
