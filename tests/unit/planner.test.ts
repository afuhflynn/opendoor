import { describe, expect, it } from "vitest";
import { extractUrls, planRequest } from "@/lib/research/planner";

describe("research planner", () => {
  it("extracts URLs from free text", () => {
    const urls = extractUrls(
      "Check https://a.example/x and http://b.example/y, thanks",
    );
    expect(urls).toEqual(["https://a.example/x", "http://b.example/y"]);
  });

  it("plans scrape for a single URL", () => {
    const plan = planRequest("please ingest https://example.com/fellowship");
    expect(plan.capability).toBe("scrape");
    expect(plan.urls).toHaveLength(1);
  });

  it("plans batchScrape for multiple URLs", () => {
    const plan = planRequest("https://a.example/1 https://b.example/2");
    expect(plan.capability).toBe("batchScrape");
    expect(plan.urls).toHaveLength(2);
  });

  it("plans parse for document URLs", () => {
    const plan = planRequest("https://example.com/guidelines.pdf");
    expect(plan.capability).toBe("parse");
  });

  it("plans search for open-ended queries", () => {
    const plan = planRequest("fully funded tech fellowships for Cameroonians");
    expect(plan.capability).toBe("search");
    expect(plan.urls).toEqual([]);
  });
});
