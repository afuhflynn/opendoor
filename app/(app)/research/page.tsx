import type { Metadata } from "next";
import { ResearchWorkspace } from "@/components/research/research-workspace";

export const metadata: Metadata = {
  title: "Research Copilot · OpenDoor",
};

export default function ResearchPage() {
  return <ResearchWorkspace />;
}
