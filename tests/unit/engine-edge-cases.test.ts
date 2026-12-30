import { describe, expect, it } from "vitest";
import {
  type EligibilityOpportunity,
  type EligibilityProfile,
  evaluateEligibility,
} from "@/lib/eligibility/engine";

const NOW = Date.UTC(2026, 11, 30, 12);

function evaluate(
  opportunity: Partial<EligibilityOpportunity>,
  profile: EligibilityProfile = {},
) {
  return evaluateEligibility(
    profile,
    { nationalityRules: { scope: "all", countries: [] }, ...opportunity },
    NOW,
  );
}

function result(
  opportunity: Partial<EligibilityOpportunity>,
  profile: EligibilityProfile,
  criterion: string,
) {
  return evaluate(opportunity, profile).checks.find(
    (check) => check.criterion === criterion,
  )?.result;
}

describe("eligibility engine edge cases", () => {
  it("treats missing nationality rules as unknown", () => {
    const evaluation = evaluateEligibility({}, {}, NOW);
    expect(evaluation.status).toBe("potentially_eligible");
    expect(evaluation.checks.map((check) => check.criterion)).toEqual([
      "Nationality",
    ]);
    expect(evaluation.missingInfo).toHaveLength(1);
  });

  it("shows listed countries when nationality rules are unclear", () => {
    const evaluation = evaluate({
      nationalityRules: { scope: "unknown", countries: ["Kenya", "Ghana"] },
    });
    expect(evaluation.checks[0].requirement).toContain("Kenya, Ghana");
  });

  it("marks an empty profile as unknown for a country list", () => {
    const evaluation = evaluate(
      { nationalityRules: { scope: "list", countries: ["Kenya"] } },
      { nationality: " ", countryOfResidence: "" },
    );
    expect(evaluation.checks[0].result).toBe("unknown");
    expect(evaluation.missingInfo).toContain(
      "Add your nationality and country of residence",
    );
  });

  it("accepts a matching country of residence when nationality differs", () => {
    expect(
      evaluate(
        { nationalityRules: { scope: "list", countries: ["Kenya"] } },
        { nationality: "Brazilian", countryOfResidence: "Kenya" },
      ).status,
    ).toBe("eligible");
  });

  it("accepts global entries and rejects non-African profiles for Africa", () => {
    const profile = { nationality: "Brazilian" };
    expect(
      evaluate(
        { nationalityRules: { scope: "list", countries: ["Worldwide"] } },
        profile,
      ).status,
    ).toBe("eligible");
    expect(
      evaluate(
        { nationalityRules: { scope: "list", countries: ["Africa"] } },
        profile,
      ).status,
    ).toBe("not_eligible");
  });

  it("applies inclusive one-sided age limits using the current date", () => {
    const profile = { dateOfBirth: "2008-12-30" };
    expect(result({ ageMin: 18 }, profile, "Age")).toBe("pass");
    expect(result({ ageMax: 18 }, profile, "Age")).toBe("pass");
    expect(result({ ageMin: 19 }, profile, "Age")).toBe("fail");
    expect(result({ ageMax: 17 }, profile, "Age")).toBe("fail");
    expect(result({ ageMin: 18 }, { dateOfBirth: "2030-01-01" }, "Age")).toBe(
      "unknown",
    );
  });

  it("handles unrestricted, unrecognized, and higher education requirements", () => {
    expect(result({ educationLevels: ["any"] }, {}, "Education level")).toBe(
      "pass",
    );
    expect(
      result(
        { educationLevels: ["vocational certificate"] },
        { educationLevel: "undergraduate" },
        "Education level",
      ),
    ).toBe("unknown");
    const higher = { educationLevels: ["", "undergraduate plus"] };
    expect(
      result(higher, { educationLevel: "postgraduate" }, "Education level"),
    ).toBe("pass");
    expect(
      result(higher, { educationLevel: "secondary" }, "Education level"),
    ).toBe("fail");
    expect(result(higher, { educationLevel: "other" }, "Education level")).toBe(
      "fail",
    );
  });

  it.each([
    [2024, "fail"],
    [2025, "pass"],
    [2027, "pass"],
    [2028, "fail"],
  ])("checks graduation year %i against inclusive limits", (year, expected) => {
    expect(
      result(
        { graduationYearMin: 2025, graduationYearMax: 2027 },
        { graduationYear: year },
        "Graduation year",
      ),
    ).toBe(expected);
  });

  it("supports one-sided graduation limits", () => {
    expect(
      result(
        { graduationYearMin: 2025 },
        { graduationYear: 2030 },
        "Graduation year",
      ),
    ).toBe("pass");
    expect(
      result(
        { graduationYearMax: 2027 },
        { graduationYear: 2020 },
        "Graduation year",
      ),
    ).toBe("pass");
  });

  it("distinguishes zero experience from missing experience", () => {
    expect(
      result(
        { experienceYearsMin: 0 },
        { experienceYears: 0 },
        "Work experience",
      ),
    ).toBe("pass");
    expect(
      result(
        { experienceYearsMin: 2 },
        { experienceYears: 0 },
        "Work experience",
      ),
    ).toBe("fail");
    expect(
      result(
        { experienceYearsMin: 2 },
        { experienceYears: 2 },
        "Work experience",
      ),
    ).toBe("pass");
  });

  it("keeps a deadline open at the exact instant and fails one millisecond later", () => {
    expect(result({ deadlineAt: NOW }, {}, "Deadline")).toBe("pass");
    expect(result({ deadlineAt: NOW - 1 }, {}, "Deadline")).toBe("fail");
  });

  it("sorts failed checks first, deduplicates missing information, and preserves inputs", () => {
    const restriction = {
      criterion: "Language",
      requirement: "French",
    };
    const profile: EligibilityProfile = { educationLevel: "secondary" };
    const opportunity: EligibilityOpportunity = {
      experienceYearsMin: 1,
      educationLevels: ["undergraduate"],
      restrictions: [restriction, restriction],
    };
    const before = structuredClone({ profile, opportunity });
    const evaluation = evaluateEligibility(profile, opportunity, NOW);
    expect(evaluation.status).toBe("not_eligible");
    expect(evaluation.checks[0].criterion).toBe("Education level");
    const order = evaluation.checks.map((check) => check.result);
    expect(order.slice(1).every((item) => item === "unknown")).toBe(true);
    expect(
      evaluation.missingInfo.filter(
        (item) => item === "Verify restriction: Language — French",
      ),
    ).toHaveLength(1);
    expect({ profile, opportunity }).toEqual(before);
  });
});
