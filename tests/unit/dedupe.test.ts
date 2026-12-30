import { describe, expect, it } from "vitest";
import {
  canonicalizeUrl,
  findDuplicateIndex,
  normalizeTitle,
  titleSimilarity,
} from "@/lib/research/dedupe";

describe("canonicalizeUrl", () => {
  it("lowercases host, strips www and tracking params, trims trailing slash", () => {
    expect(
      canonicalizeUrl(
        "https://www.Example.com/Path/?utm_source=x&utm_medium=y&id=42",
      ),
    ).toBe("https://example.com/Path?id=42");
    expect(canonicalizeUrl("https://example.com/fellowship/")).toBe(
      "https://example.com/fellowship",
    );
  });

  it("removes fbclid/gclid/ref tracking parameters", () => {
    const canonical = canonicalizeUrl(
      "https://example.com/p?fbclid=abc&gclid=def&keep=1",
    );
    expect(canonical).toBe("https://example.com/p?keep=1");
  });
});

describe("title similarity", () => {
  it("normalizes punctuation and case", () => {
    expect(normalizeTitle("Google  Fellowship, 2027!")).toBe(
      "google fellowship 2027",
    );
  });

  it("scores near-identical titles high and unrelated titles low", () => {
    expect(
      titleSimilarity(
        "Mastercard Foundation Scholars Program 2027",
        "Mastercard Foundation Scholars Program 2027/2028",
      ),
    ).toBeGreaterThan(0.8);
    expect(
      titleSimilarity("Google Summer of Code", "Cameroon Agricultural Grant"),
    ).toBeLessThan(0.3);
  });
});

describe("findDuplicateIndex", () => {
  const existing = [
    {
      _id: "opp1",
      title: "Mastercard Foundation Scholars Program",
      organization: "Mastercard Foundation",
      deadlineAt: Date.UTC(2027, 0, 15),
      canonicalUrl: "https://example.com/mastercard",
    },
    {
      _id: "opp2",
      title: "Google AI Residency",
      organization: "Google",
      deadlineAt: Date.UTC(2026, 11, 1),
    },
  ];

  it("matches by canonical URL first", () => {
    const index = findDuplicateIndex(
      {
        title: "Totally Different Title",
        organization: "Other",
        canonicalUrl: "https://www.example.com/mastercard?utm_campaign=x",
      },
      existing,
    );
    expect(index).toBe(0);
  });

  it("matches fuzzy title + organization with different URL", () => {
    const index = findDuplicateIndex(
      {
        title: "Mastercard Foundation Scholars Program 2027",
        organization: "Mastercard Foundation",
        deadlineAt: Date.UTC(2027, 0, 16),
      },
      existing,
    );
    expect(index).toBe(0);
  });

  it("does not merge unrelated opportunities", () => {
    const index = findDuplicateIndex(
      {
        title: "Cameroon Rural Health Grant",
        organization: "Ministry of Health",
      },
      existing,
    );
    expect(index).toBeNull();
  });
});
