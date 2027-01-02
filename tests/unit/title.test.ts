import { describe, expect, it } from "vitest";
import { SUGGESTED_PROMPTS } from "@/lib/ai/suggestions";
import {
  buildThreadTitle,
  DEFAULT_THREAD_TITLE,
  MAX_THREAD_TITLE_LENGTH,
} from "@/lib/ai/title";
import {
  APPROVAL_REQUIRED_TOOLS,
  getToolLabel,
  isApprovalRequiredTool,
} from "@/lib/ai/tool-labels";

describe("thread title derivation", () => {
  it("falls back to the default for blank input", () => {
    expect(buildThreadTitle("")).toBe(DEFAULT_THREAD_TITLE);
    expect(buildThreadTitle("   \n\t ")).toBe(DEFAULT_THREAD_TITLE);
    expect(buildThreadTitle(undefined)).toBe(DEFAULT_THREAD_TITLE);
  });

  it("strips markdown and collapses whitespace", () => {
    expect(buildThreadTitle("  **Fully** funded   `tech` fellowships ")).toBe(
      "Fully funded tech fellowships",
    );
  });

  it("caps long titles at 60 characters with an ellipsis", () => {
    const title = buildThreadTitle("a".repeat(120));
    expect(title.length).toBeLessThanOrEqual(MAX_THREAD_TITLE_LENGTH);
    expect(title.endsWith("…")).toBe(true);
  });

  it("strips control characters", () => {
    expect(buildThreadTitle("Hello\u0000world\u001f")).toBe("Hello world");
  });
});

describe("suggested prompts", () => {
  it("ships the three locked defaults", () => {
    expect([...SUGGESTED_PROMPTS]).toEqual([
      "Fully funded tech fellowships open to Cameroonians",
      "What closes in the next 14 days?",
      "What am I missing for this scholarship?",
    ]);
  });
});

describe("tool labels and approvals", () => {
  it("marks side-effect tools as approval-gated", () => {
    expect([...APPROVAL_REQUIRED_TOOLS]).toEqual([
      "saveOpportunity",
      "createApplication",
      "addApplicationTask",
      "deepResearch",
    ]);
    expect(isApprovalRequiredTool("saveOpportunity")).toBe(true);
    expect(isApprovalRequiredTool("deepResearch")).toBe(true);
    expect(isApprovalRequiredTool("searchOpportunities")).toBe(false);
  });

  it("returns friendly labels and humanizes unknown tools", () => {
    expect(getToolLabel("getOpportunity")).toBe("Looked up opportunity");
    expect(getToolLabel("deepResearch")).toBe("Queued deep research");
    expect(getToolLabel("someNewTool")).toBe("Some New Tool");
  });
});
