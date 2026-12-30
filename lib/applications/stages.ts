export const APPLICATION_STAGES = [
  "preparing",
  "submitted",
  "interview",
  "accepted",
  "rejected",
] as const;

export type ApplicationStage = (typeof APPLICATION_STAGES)[number];

/** Forward pipeline (rejected is a terminal side state). */
export const STAGE_FLOW: ApplicationStage[] = [
  "preparing",
  "submitted",
  "interview",
  "accepted",
];

interface StageMeta {
  label: string;
  hint: string;
  badge: string;
  dot: string;
  columnAccent: string;
}

export const STAGE_META: Record<ApplicationStage, StageMeta> = {
  preparing: {
    label: "Preparing",
    hint: "Documents, tasks and essays",
    badge: "bg-[#e7ecfb] text-[#2f46a8] dark:bg-[#232c4d] dark:text-[#aab9f5]",
    dot: "bg-[#5b73d6]",
    columnAccent: "border-t-[#5b73d6]",
  },
  submitted: {
    label: "Submitted",
    hint: "Application sent",
    badge: "bg-[#e4effb] text-[#1c5fa8] dark:bg-[#1c3350] dark:text-[#9cc8f5]",
    dot: "bg-[#2f86d6]",
    columnAccent: "border-t-[#2f86d6]",
  },
  interview: {
    label: "Interview",
    hint: "Next round or assessment",
    badge: "bg-[#fbf0d6] text-[#8a5a00] dark:bg-[#3d3117] dark:text-[#e8c877]",
    dot: "bg-[#d9a441]",
    columnAccent: "border-t-[#d9a441]",
  },
  accepted: {
    label: "Accepted",
    hint: "Offer or success",
    badge: "bg-[#e6f3ea] text-[#256b41] dark:bg-[#1f3a2b] dark:text-[#93d8ae]",
    dot: "bg-[#2e6b4f]",
    columnAccent: "border-t-[#2e6b4f]",
  },
  rejected: {
    label: "Rejected",
    hint: "Closed — keep the next door open",
    badge: "bg-[#fbe7e7] text-[#9b2c2c] dark:bg-[#3d2020] dark:text-[#f0a3a3]",
    dot: "bg-[#9b2c2c]",
    columnAccent: "border-t-[#9b2c2c]",
  },
};

export function stageMeta(stage?: string | null): StageMeta {
  return (
    STAGE_META[(stage ?? "preparing") as ApplicationStage] ??
    STAGE_META.preparing
  );
}

export function isTerminalStage(stage: ApplicationStage): boolean {
  return stage === "accepted" || stage === "rejected";
}

export function nextStage(stage: ApplicationStage): ApplicationStage | null {
  const index = STAGE_FLOW.indexOf(stage);
  if (index === -1 || index === STAGE_FLOW.length - 1) return null;
  return STAGE_FLOW[index + 1] ?? null;
}
