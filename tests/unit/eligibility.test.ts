import { describe, expect, it } from "vitest";
import {
  type EligibilityOpportunity,
  type EligibilityProfile,
  ENGINE_VERSION,
  evaluateEligibility,
} from "@/lib/eligibility/engine";
import {
  calculateAge,
  countriesMatch,
  normalizeCountry,
} from "@/lib/eligibility/normalize";
import { scoreRelevance } from "@/lib/eligibility/ranking";

const NOW = Date.UTC(2026, 11, 30, 12, 0, 0);
const DEADLINE = Date.UTC(2027, 5, 30, 23, 59, 0);

const profile: EligibilityProfile = {
  nationality: "Cameroonian",
  countryOfResidence: "Cameroon",
  dateOfBirth: "2003-05-14",
  educationLevel: "undergraduate",
  fieldOfStudy: "Computer Science",
  graduationYear: 2027,
  experienceYears: 2,
  skills: ["React", "TypeScript", "Python", "Climate"],
  interests: ["Open source", "AI", "Education"],
  careerGoals: "Build climate technology and contribute to open source.",
  entrepreneurshipInterests: ["Climate tech"],
  preferredCategories: ["Fellowship", "Internship"],
  preferredFunding: ["Fully funded", "Paid"],
  preferredLocations: ["Cameroon", "Africa"],
  preferredWorkModes: ["Remote"],
};

const opportunity: EligibilityOpportunity = {
  nationalityRules: { scope: "list", countries: ["Cameroon", "Nigeria"] },
  ageMin: 18,
  ageMax: 30,
  educationLevels: ["undergraduate"],
  fieldsOfStudy: ["Computer Science", "Software Engineering"],
  graduationYearMin: 2025,
  graduationYearMax: 2029,
  experienceYearsMin: 1,
  deadlineType: "fixed",
  deadlineAt: DEADLINE,
};

describe("eligibility normalization", () => {
  it("normalizes country aliases and diacritics", () => {
    expect(normalizeCountry("Cameroonian")).toBe("cameroon");
    expect(normalizeCountry("Côte d’Ivoire")).toBe("cote d ivoire");
    expect(normalizeCountry("USA")).toBe("united states");
    expect(countriesMatch("Cameroun", "Cameroon")).toBe(true);
    expect(countriesMatch("Nigeria", "Cameroon")).toBe(false);
  });

  it("calculates age in whole years on a reference date", () => {
    expect(calculateAge("2003-05-14", Date.UTC(2027, 4, 13))).toBe(23);
    expect(calculateAge("2003-05-14", Date.UTC(2027, 4, 14))).toBe(24);
    expect(calculateAge("invalid", NOW)).toBeUndefined();
  });
});

describe("deterministic eligibility engine", () => {
  it("marks a matching profile eligible", () => {
    const result = evaluateEligibility(profile, opportunity, NOW);
    expect(result.status).toBe("eligible");
    expect(result.engineVersion).toBe(ENGINE_VERSION);
    expect(result.missingInfo).toEqual([]);
    expect(result.checks.every((check) => check.result === "pass")).toBe(true);
  });

  it("accepts all nationalities regardless of profile", () => {
    const result = evaluateEligibility(
      { ...profile, nationality: "Brazilian", countryOfResidence: "Brazil" },
      {
        ...opportunity,
        nationalityRules: { scope: "all", countries: [] },
      },
      NOW,
    );
    expect(result.status).toBe("eligible");
  });

  it("supports continental eligibility lists", () => {
    const result = evaluateEligibility(
      { ...profile, nationality: "Kenyan", countryOfResidence: "Kenya" },
      {
        ...opportunity,
        nationalityRules: { scope: "list", countries: ["Africa"] },
      },
      NOW,
    );
    expect(result.status).toBe("eligible");
  });

  it("fails a nationality outside the accepted list", () => {
    const result = evaluateEligibility(
      {
        ...profile,
        nationality: "Brazilian",
        countryOfResidence: "Brazil",
      },
      opportunity,
      NOW,
    );
    expect(result.status).toBe("not_eligible");
    expect(
      result.checks.find((check) => check.criterion === "Nationality")?.result,
    ).toBe("fail");
  });

  it("returns potentially eligible with missing info for unknown nationality rules", () => {
    const result = evaluateEligibility(
      profile,
      {
        ...opportunity,
        nationalityRules: { scope: "unknown", countries: [] },
      },
      NOW,
    );
    expect(result.status).toBe("potentially_eligible");
    expect(result.missingInfo).toContain(
      "Confirm nationality/residence eligibility on the official page",
    );
  });

  it("checks age at the deadline, not today", () => {
    const deadline = Date.UTC(2028, 0, 1);
    const result = evaluateEligibility(
      { ...profile, dateOfBirth: "2000-06-01" },
      {
        ...opportunity,
        ageMin: 26,
        ageMax: 30,
        deadlineAt: deadline,
      },
      NOW,
    );
    const ageCheck = result.checks.find((check) => check.criterion === "Age");
    expect(ageCheck?.result).toBe("pass");
    expect(ageCheck?.userValue).toContain("27 years old");
    expect(result.status).toBe("eligible");
  });

  it("fails when age is outside the allowed range", () => {
    const result = evaluateEligibility(
      { ...profile, dateOfBirth: "1990-01-01" },
      opportunity,
      NOW,
    );
    expect(result.status).toBe("not_eligible");
    expect(
      result.checks.find((check) => check.criterion === "Age")?.result,
    ).toBe("fail");
  });

  it("handles education mismatch and 'or above' requirements", () => {
    const mismatch = evaluateEligibility(
      { ...profile, educationLevel: "postgraduate" },
      { ...opportunity, educationLevels: ["undergraduate"] },
      NOW,
    );
    expect(
      mismatch.checks.find((check) => check.criterion === "Education level")
        ?.result,
    ).toBe("fail");

    const orAbove = evaluateEligibility(
      { ...profile, educationLevel: "postgraduate" },
      { ...opportunity, educationLevels: ["undergraduate or above"] },
      NOW,
    );
    expect(orAbove.status).toBe("eligible");
  });

  it("fails a field of study mismatch and matches STEM umbrella", () => {
    const mismatch = evaluateEligibility(
      { ...profile, fieldOfStudy: "Law" },
      opportunity,
      NOW,
    );
    expect(mismatch.status).toBe("not_eligible");

    const stem = evaluateEligibility(
      { ...profile, fieldOfStudy: "Computer Science" },
      { ...opportunity, fieldsOfStudy: ["STEM"] },
      NOW,
    );
    expect(stem.status).toBe("eligible");
  });

  it("marks missing profile data as unknown rather than failing", () => {
    const result = evaluateEligibility(
      {
        ...profile,
        dateOfBirth: undefined,
        educationLevel: undefined,
        fieldOfStudy: undefined,
        graduationYear: undefined,
        experienceYears: undefined,
      },
      opportunity,
      NOW,
    );
    expect(result.status).toBe("potentially_eligible");
    expect(result.missingInfo.length).toBeGreaterThanOrEqual(4);
    expect(
      result.checks.some(
        (check) => check.criterion === "Nationality" && check.result === "pass",
      ),
    ).toBe(true);
  });

  it("fails a passed deadline and lets fail win over unknown checks", () => {
    const result = evaluateEligibility(
      { ...profile, dateOfBirth: undefined },
      {
        ...opportunity,
        deadlineAt: NOW - 24 * 60 * 60 * 1000,
        nationalityRules: { scope: "unknown", countries: [] },
      },
      NOW,
    );
    expect(result.status).toBe("not_eligible");
    expect(result.checks[0].result).toBe("fail");
  });

  it("surfaces unknown restrictions as missing information", () => {
    const result = evaluateEligibility(
      profile,
      {
        ...opportunity,
        restrictions: [
          {
            criterion: "Residency",
            requirement: "Must be based in Cameroon",
            acceptedValues: ["Cameroon"],
          },
        ],
      },
      NOW,
    );
    expect(result.status).toBe("potentially_eligible");
    expect(result.missingInfo).toContain(
      "Verify restriction: Residency — Must be based in Cameroon",
    );
  });
});

describe("relevance ranking", () => {
  it("scores a strong profile match highly with reasons", () => {
    const ranking = scoreRelevance(profile, {
      ...opportunity,
      title: "Africa Open Source Climate Fellowship",
      organization: "Open Source Africa",
      category: "fellowship",
      summary:
        "Paid remote fellowship for African developers building open source climate and AI tools.",
      description:
        "Work with mentors on React, TypeScript, and Python projects in climate technology.",
      locationScope: "africa",
      countries: ["Cameroon", "Kenya"],
      workModes: ["remote"],
      fundingType: "paid",
      benefits: ["Mentorship", "Stipend"],
    });
    expect(ranking.score).toBeGreaterThanOrEqual(70);
    expect(ranking.score).toBeLessThanOrEqual(100);
    expect(ranking.reasons.length).toBeGreaterThan(2);
  });

  it("keeps relevance independent from deterministic eligibility", () => {
    const failingOpportunity = {
      ...opportunity,
      title: "Climate Fellowship",
      category: "fellowship",
      locationScope: "worldwide",
      workModes: ["remote"],
      fundingType: "fully_funded",
      summary: "Fully funded remote fellowship in climate technology.",
      nationalityRules: { scope: "list" as const, countries: ["Kenya"] },
      deadlineAt: NOW - 1000,
    };
    const eligibility = evaluateEligibility(profile, failingOpportunity, NOW);
    const ranking = scoreRelevance(profile, failingOpportunity);
    expect(eligibility.status).toBe("not_eligible");
    expect(ranking.score).toBeGreaterThan(0);
  });

  it("returns a low score for an unrelated opportunity", () => {
    const ranking = scoreRelevance(
      {
        nationality: "Cameroonian",
        countryOfResidence: "Cameroon",
        fieldOfStudy: "Computer Science",
        skills: ["React"],
        interests: ["AI"],
        preferredCategories: ["Fellowship"],
        preferredFunding: ["Fully funded"],
        preferredLocations: ["Cameroon"],
        preferredWorkModes: ["Remote"],
      },
      {
        title: "Marine Biology Field Course",
        organization: "Ocean Institute",
        category: "conference",
        summary: "Onsite marine biology workshop in Australia.",
        description: "Coral reef fieldwork for biology students.",
        locationScope: "other",
        countries: ["Australia"],
        workModes: ["onsite"],
        fundingType: "unpaid",
        nationalityRules: { scope: "all", countries: [] },
        deadlineType: "open",
      },
    );
    expect(ranking.score).toBeLessThan(25);
  });
});
