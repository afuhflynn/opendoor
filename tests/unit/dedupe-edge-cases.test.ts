import { describe, expect, it } from "vitest";
import {
  canonicalizeUrl,
  findDuplicateIndex,
  normalizeOrganization,
  normalizeTitle,
  titleSimilarity,
} from "@/lib/research/dedupe";

const DAY = 24 * 60 * 60 * 1000;

describe("deduplication normalization", () => {
  it("preserves root paths and removes fragments, default ports, and repeated tracking parameters", () => {
    expect(canonicalizeUrl("https://example.com/")).toBe(
      "https://example.com/",
    );
    expect(
      canonicalizeUrl(
        "https://example.com:443/a///?UTM_Source=a&UTM_Source=b&PK_id=1&mtm_x=2&id=1&id=2#apply",
      ),
    ).toBe("https://example.com/a?id=1&id=2");
  });

  it("trims invalid URLs and produces idempotent canonical URLs", () => {
    expect(canonicalizeUrl("  not a url  ")).toBe("not a url");
    const canonical = canonicalizeUrl(
      "https://www.example.com/program/?b=2&ref=newsletter",
    );
    expect(canonicalizeUrl(canonical)).toBe(canonical);
  });

  it("removes accents and organization suffixes", () => {
    expect(normalizeTitle("  Éducation — Côte d’Ivoire  ")).toBe(
      "education cote d ivoire",
    );
    expect(normalizeOrganization("Mastercard Foundation Inc.")).toBe(
      "mastercard",
    );
  });

  it("is symmetric and returns zero when a title has no meaningful tokens", () => {
    expect(titleSimilarity("", "Climate Fellowship")).toBe(0);
    expect(titleSimilarity("The and of", "Climate Fellowship")).toBe(0);
    expect(titleSimilarity("Climate Fellowship", "CLIMATE FELLOWSHIP")).toBe(1);
    expect(
      titleSimilarity("Climate Fellowship Africa", "Climate Fellowship Kenya"),
    ).toBe(
      titleSimilarity("Climate Fellowship Kenya", "Climate Fellowship Africa"),
    );
  });
});

describe("duplicate selection", () => {
  it("prefers an exact URL over an earlier fuzzy match", () => {
    const existing = [
      { title: "Climate Fellowship", organization: "Alpha" },
      {
        title: "Different Programme",
        organization: "Beta",
        canonicalUrl: "https://example.com/climate",
      },
    ];
    expect(
      findDuplicateIndex(
        {
          title: "Climate Fellowship",
          organization: "Alpha",
          canonicalUrl: "https://example.com/climate?utm_source=mail",
        },
        existing,
      ),
    ).toBe(1);
  });

  it("returns null for an empty catalogue", () => {
    expect(
      findDuplicateIndex({ title: "Climate Fellowship", organization: "" }, []),
    ).toBeNull();
  });

  it.each([
    [0, 0],
    [6, 0],
    [7, null],
    [30, null],
  ])("uses deadlines %i days apart to resolve partial title matches", (days, expected) => {
    const start = Date.UTC(2027, 0, 1);
    expect(
      findDuplicateIndex(
        {
          title: "Climate youth leadership programme",
          organization: "Alpha",
          deadlineAt: start + days * DAY,
        },
        [
          {
            title: "Climate youth leadership grant",
            organization: "Beta",
            deadlineAt: start,
          },
        ],
      ),
    ).toBe(expected);
  });

  it("matches partial titles through normalized organizations", () => {
    const candidate = {
      title: "Climate youth leadership programme",
      organization: "Alpha Foundation",
    };
    expect(
      findDuplicateIndex(candidate, [
        {
          title: "Climate youth leadership grant",
          organization: "ALPHA Inc",
        },
      ]),
    ).toBe(0);
    expect(
      findDuplicateIndex({ ...candidate, organization: "" }, [
        { title: "Climate youth leadership grant", organization: "" },
      ]),
    ).toBeNull();
  });

  it("matches nearly identical titles even when organizations differ", () => {
    expect(
      findDuplicateIndex(
        { title: "Climate Fellowship", organization: "Alpha" },
        [{ title: "The Climate Fellowship", organization: "Beta" }],
      ),
    ).toBe(0);
  });
});
