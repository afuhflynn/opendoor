import { describe, expect, it } from "vitest";
import {
  calculateAge,
  countriesMatch,
  daysUntil,
  educationRank,
  fieldMatches,
  normalizeCategory,
  normalizeCountry,
  normalizeEducationLevel,
  normalizeFunding,
  normalizeWorkMode,
  parseDate,
  tokenize,
} from "@/lib/eligibility/normalize";

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 30);

describe("text and country normalization", () => {
  it("tokenizes accented text and ignores punctuation", () => {
    expect(tokenize("  Développeur—Étudiant, 2027! ")).toEqual([
      "developpeur",
      "etudiant",
      "2027",
    ]);
    expect(tokenize(" -- ")).toEqual([]);
  });

  it("never matches empty countries and keeps unknown countries normalized", () => {
    expect(normalizeCountry(null)).toBe("");
    expect(normalizeCountry("...")).toBe("");
    expect(countriesMatch(undefined, "")).toBe(false);
    expect(countriesMatch("", "")).toBe(false);
    expect(normalizeCountry("New-Zealand")).toBe("new zealand");
    expect(countriesMatch("New Zealand", "NEW ZEALAND")).toBe(true);
    expect(countriesMatch("Guinea", "Equatorial Guinea")).toBe(false);
  });
});

describe("preference normalization", () => {
  it("normalizes category, funding, and work mode aliases", () => {
    expect(normalizeCategory("Incubator")).toBe("accelerator");
    expect(normalizeCategory("Summits")).toBe("summits");
    expect(normalizeCategory(undefined)).toBe("");
    expect(normalizeFunding("Fully-Funded")).toBe("fully_funded");
    expect(normalizeFunding("fully_funded")).toBe("fully_funded");
    expect(normalizeFunding("Volunteer")).toBe("unpaid");
    expect(normalizeFunding(null)).toBe("unknown");
    expect(normalizeFunding("Negotiable")).toBe("unknown");
    expect(normalizeWorkMode("Virtual")).toBe("remote");
    expect(normalizeWorkMode("In-person")).toBe("onsite");
    expect(normalizeWorkMode("HYBRID")).toBe("hybrid");
    expect(normalizeWorkMode(undefined)).toBe("");
  });

  it("normalizes and orders education levels", () => {
    expect(normalizeEducationLevel("Bachelor's Degree")).toBe("undergraduate");
    expect(normalizeEducationLevel("MSc")).toBe("postgraduate");
    expect(normalizeEducationLevel("PhD")).toBe("graduate");
    expect(normalizeEducationLevel("unknown programme")).toBeUndefined();
    expect(educationRank("secondary")).toBeLessThan(
      educationRank("undergraduate"),
    );
    expect(educationRank("other")).toBe(-1);
    expect(educationRank(undefined)).toBe(-1);
  });

  it("matches unrestricted and reordered fields without accepting non-STEM fields as STEM", () => {
    expect(fieldMatches(undefined, ["any"])).toBe(false);
    expect(fieldMatches("Law", [])).toBe(true);
    expect(fieldMatches("Law", ["All"])).toBe(true);
    expect(
      fieldMatches("Science of Computer Systems", ["Computer Systems"]),
    ).toBe(true);
    expect(
      fieldMatches("Systems, Applied Computer", ["Computer Systems"]),
    ).toBe(true);
    expect(fieldMatches("History", ["STEM"])).toBe(false);
  });
});

describe("date normalization", () => {
  it("parses strings, numbers, and Date objects into the same instant", () => {
    expect(parseDate("2026-12-30T00:00:00.000Z")).toBe(NOW);
    expect(parseDate(NOW)).toBe(NOW);
    expect(parseDate(new Date(NOW))).toBe(NOW);
    expect(parseDate(0)).toBe(0);
  });

  it("rejects missing and invalid dates", () => {
    for (const value of [
      undefined,
      null,
      "",
      "not a date",
      Number.NaN,
      Number.POSITIVE_INFINITY,
      new Date(Number.NaN),
    ]) {
      expect(parseDate(value)).toBeUndefined();
    }
  });

  it("handles birth dates in earlier months, future dates, and leap days", () => {
    expect(calculateAge("2003-12-01", NOW)).toBe(23);
    expect(calculateAge("2003-12-31", NOW)).toBe(22);
    expect(calculateAge("2026-12-30", NOW)).toBe(0);
    expect(calculateAge("2027-01-01", NOW)).toBeUndefined();
    expect(calculateAge("2003-01-01", "invalid")).toBeUndefined();
    expect(calculateAge("2004-02-29", "2025-02-28")).toBe(20);
    expect(calculateAge("2004-02-29", "2025-03-01")).toBe(21);
  });

  it("rounds remaining days up and returns negative days after a deadline", () => {
    expect(daysUntil(NOW, NOW)).toBe(0);
    expect(daysUntil(NOW + 1, NOW)).toBe(1);
    expect(daysUntil(NOW + 2 * DAY, NOW)).toBe(2);
    expect(daysUntil(NOW - 2 * DAY, NOW)).toBe(-2);
    expect(daysUntil(null, NOW)).toBeUndefined();
    expect(daysUntil(NOW, "invalid")).toBeUndefined();
  });
});
