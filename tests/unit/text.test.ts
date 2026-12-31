import { describe, expect, it } from "vitest";
import { clampBoundedProfileStrings, smartTruncate } from "../../lib/text";

describe("smartTruncate", () => {
  it("returns short text unchanged", () => {
    expect(smartTruncate("hello world", 100)).toBe("hello world");
  });

  it("trims surrounding whitespace", () => {
    expect(smartTruncate("  padded  ", 100)).toBe("padded");
  });

  it("cuts near a sentence boundary instead of mid-sentence", () => {
    const first =
      "This is a reasonably long first sentence that ends near the limit.";
    const text = `${first} ${"extra ".repeat(30)}`;
    const result = smartTruncate(text, first.length + 12);
    expect(result).toBe(first);
  });

  it("falls back to a word boundary", () => {
    const text = "word ".repeat(40).trim();
    const result = smartTruncate(text, 60);
    expect(result.length).toBeLessThanOrEqual(60);
    expect(result.includes("  ")).toBe(false);
  });

  it("handles empty and nullish input", () => {
    expect(smartTruncate("", 10)).toBe("");
    expect(smartTruncate(undefined, 10)).toBe("");
    expect(smartTruncate(null, 10)).toBe("");
  });
});

describe("clampBoundedProfileStrings", () => {
  it("clamps over-long single-line fields but leaves goals intact", () => {
    const body = {
      displayName: "A".repeat(200),
      headline: "H".repeat(300),
      institution: "U".repeat(300),
      careerGoals: "G".repeat(5000),
    };
    const clamped = clampBoundedProfileStrings(body);
    expect(clamped.displayName.length).toBeLessThanOrEqual(80);
    expect(clamped.headline.length).toBeLessThanOrEqual(120);
    expect(clamped.institution.length).toBeLessThanOrEqual(160);
    // Free-form goals are not bounded by the clamp helper.
    expect(clamped.careerGoals.length).toBe(5000);
  });

  it("passes through non-string and short values", () => {
    const body = { displayName: "Ada", count: 3, ok: true };
    const clamped = clampBoundedProfileStrings(body);
    expect(clamped).toEqual(body);
  });
});
