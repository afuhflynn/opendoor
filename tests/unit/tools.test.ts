import { describe, expect, it } from "vitest";
import { CitationRegistry } from "@/lib/ai/citations";
import type { CopilotFetchMutation, CopilotFetchQuery } from "@/lib/ai/tools";
import {
  clampInteger,
  createCopilotTools,
  opportunitySlugSchema,
  parseDateInput,
  searchOpportunitiesInputSchema,
} from "@/lib/ai/tools";

const fakeDeps = (webResearchEnabled = false) => ({
  fetchQuery: (async () => []) as unknown as CopilotFetchQuery,
  fetchMutation: (async () => null) as unknown as CopilotFetchMutation,
  citations: new CitationRegistry(),
  flags: { webResearchEnabled },
});

describe("copilot tool schemas", () => {
  it("validates opportunity slugs", () => {
    expect(opportunitySlugSchema.parse("example-fellowship-2027")).toBe(
      "example-fellowship-2027",
    );
    expect(() => opportunitySlugSchema.parse("Example Fellowship")).toThrow();
    expect(() => opportunitySlugSchema.parse("../etc/passwd")).toThrow();
    expect(() => opportunitySlugSchema.parse("a")).toThrow();
  });

  it("bounds search queries and accepts optional filters", () => {
    expect(
      searchOpportunitiesInputSchema.safeParse({ query: "fellowships" })
        .success,
    ).toBe(true);
    expect(
      searchOpportunitiesInputSchema.safeParse({ query: "" }).success,
    ).toBe(false);
    expect(
      searchOpportunitiesInputSchema.safeParse({
        query: "x".repeat(201),
      }).success,
    ).toBe(false);
  });

  it("clamps numeric limits", () => {
    expect(clampInteger(undefined, 1, 6, 5)).toBe(5);
    expect(clampInteger(0, 1, 6, 5)).toBe(1);
    expect(clampInteger(99, 1, 6, 5)).toBe(6);
    expect(clampInteger(3.9, 1, 6, 5)).toBe(3);
    expect(clampInteger(Number.NaN, 1, 6, 5)).toBe(5);
  });

  it("registers only the expected tools and gates webResearch", () => {
    expect(Object.keys(createCopilotTools(fakeDeps(false)))).toEqual([
      "searchOpportunities",
      "getOpportunity",
      "checkMyEligibility",
      "listUpcomingDeadlines",
      "saveOpportunity",
      "createApplication",
      "addApplicationTask",
    ]);
    expect(createCopilotTools(fakeDeps(true))).toHaveProperty("webResearch");
  });
});

describe("tool date parsing", () => {
  it("accepts ISO dates, timestamps and epoch ms", () => {
    const date = parseDateInput("2027-03-15");
    expect(date.ok).toBe(true);
    if (date.ok) {
      expect(date.value).toBe(Date.parse("2027-03-15T23:59:59.999Z"));
    }
    const iso = parseDateInput("2027-03-15T12:00:00.000Z");
    expect(iso.ok).toBe(true);
    const epoch = parseDateInput(Date.UTC(2027, 2, 15));
    expect(epoch.ok).toBe(true);
    expect(parseDateInput(undefined)).toEqual({ ok: true, value: undefined });
  });

  it("rejects nonsense and out-of-range dates", () => {
    expect(parseDateInput("not-a-date").ok).toBe(false);
    expect(parseDateInput("").ok).toBe(false);
    expect(parseDateInput(-5).ok).toBe(false);
    expect(parseDateInput(Date.UTC(1990, 0, 1)).ok).toBe(false);
    expect(parseDateInput("1999-01-01").ok).toBe(false);
  });
});
