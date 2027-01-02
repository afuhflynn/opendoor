import type { Metadata } from "next";
import { ResearchWorkspace } from "@/components/research/research-workspace";

export const metadata: Metadata = {
  title: "Research · OpenDoor",
};

export default async function ResearchThreadPage({
  params,
}: {
  params: Promise<{ threadId: string }>;
}) {
  const { threadId } = await params;
  return <ResearchWorkspace threadId={threadId} />;
}
