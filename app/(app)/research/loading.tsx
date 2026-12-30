import { ResearchSkeleton } from "@/components/research/research-conversation";

export default function ResearchLoading() {
  return (
    <main className="flex min-h-dvh bg-background">
      <ResearchSkeleton />
    </main>
  );
}
