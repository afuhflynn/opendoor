import { Suspense } from "react";
import { ResearchWorkspace } from "@/components/research/research-workspace";

export const metadata = { title: "Research conversation" };

export default function ResearchThreadPage({
  params,
}: {
  params: Promise<{ threadId: string }>;
}) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <ThreadContent params={params} />
    </Suspense>
  );
}

async function ThreadContent({
  params,
}: {
  params: Promise<{ threadId: string }>;
}) {
  const { threadId } = await params;
  return <ResearchWorkspace threadId={threadId} />;
}
