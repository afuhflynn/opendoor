export default function Loading() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-6 px-6 py-16">
      <div className="h-4 w-28 animate-pulse rounded bg-muted" />
      <div className="h-12 w-full max-w-xl animate-pulse rounded bg-muted" />
      <div className="h-12 w-full max-w-md animate-pulse rounded bg-muted" />
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
        <div className="h-48 animate-pulse rounded-xl bg-muted" />
      </div>
    </main>
  );
}
