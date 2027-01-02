/**
 * Friendly tool labels shared between the system prompt tool trace UI and
 * unit tests. Pure/client-safe.
 */

export const TOOL_LABELS: Record<string, string> = {
  searchOpportunities: "Searched opportunities",
  getOpportunity: "Looked up opportunity",
  checkMyEligibility: "Checked eligibility",
  listUpcomingDeadlines: "Upcoming deadlines",
  webResearch: "Web search",
  deepResearch: "Queued deep research",
  saveOpportunity: "Saved opportunity",
  createApplication: "Started application",
  addApplicationTask: "Added task",
};

export const APPROVAL_REQUIRED_TOOLS = [
  "saveOpportunity",
  "createApplication",
  "addApplicationTask",
  "deepResearch",
] as const;

export type ApprovalRequiredTool = (typeof APPROVAL_REQUIRED_TOOLS)[number];

export function isApprovalRequiredTool(
  toolName: string,
): toolName is ApprovalRequiredTool {
  return (APPROVAL_REQUIRED_TOOLS as readonly string[]).includes(toolName);
}

export function getToolLabel(toolName: string): string {
  const known = TOOL_LABELS[toolName];
  if (known) return known;
  const spaced = toolName
    .replace(/[-_]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
  if (!spaced) return "Tool";
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}
