import { SavedList } from "@/components/saved/saved-list";

export const metadata = { title: "Saved" };

export default function SavedPage() {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pt-5 pb-24 sm:px-6 md:px-8 lg:pt-8">
      <header className="mb-6 space-y-2">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted-foreground">
          OpenDoor / Saved
        </p>
        <h1 className="font-display text-3xl font-bold tracking-tight md:text-4xl">
          Saved &amp; watched
        </h1>
        <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
          Your shortlist. Watch an opportunity to track source changes, add a
          note, or turn it into an application.
        </p>
      </header>
      <SavedList />
    </div>
  );
}
