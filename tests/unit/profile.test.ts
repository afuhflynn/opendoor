import { describe, expect, it } from "vitest";
import {
  onboardingStepSchemas,
  profileDraftSchema,
} from "@/lib/contracts/profile";
import { calculateProfileCompleteness } from "@/lib/profile/completeness";
import { formatTimeRemaining } from "@/lib/time";

const validDraft = {
  displayName: "Ada Nfor",
  headline: "CS student building climate tools",
  countryOfResidence: "Cameroon",
  nationality: "Cameroonian",
  dateOfBirth: "2003-05-14",
  educationLevel: "undergraduate" as const,
  fieldOfStudy: "Computer Science",
  graduationYear: 2027,
  institution: "University of Buea",
  skills: ["React", "Python"],
  interests: ["Climate", "AI"],
  experienceYears: 2,
  careerGoals: "Find funded fellowships and internships in climate technology.",
  entrepreneurshipInterests: ["Climate tech"],
  preferredCategories: ["Fellowship", "Internship"],
  preferredFunding: ["Fully funded"],
  preferredLocations: ["Cameroon", "Remote"],
  preferredWorkModes: ["Remote", "Hybrid"],
};

describe("profile contracts", () => {
  it("accepts a complete onboarding draft", () => {
    const parsed = profileDraftSchema.safeParse(validDraft);
    expect(parsed.success).toBe(true);
  });

  it("rejects missing identity fields and short career goals", () => {
    expect(
      profileDraftSchema.safeParse({ ...validDraft, displayName: "A" }).success,
    ).toBe(false);
    expect(
      profileDraftSchema.safeParse({ ...validDraft, countryOfResidence: "" })
        .success,
    ).toBe(false);
    expect(
      profileDraftSchema.safeParse({ ...validDraft, careerGoals: "too short" })
        .success,
    ).toBe(false);
  });

  it("validates each onboarding step independently", () => {
    expect(
      onboardingStepSchemas.identity.safeParse({
        displayName: validDraft.displayName,
        countryOfResidence: validDraft.countryOfResidence,
        nationality: validDraft.nationality,
        dateOfBirth: validDraft.dateOfBirth,
      }).success,
    ).toBe(true);

    expect(
      onboardingStepSchemas.education.safeParse({
        educationLevel: "undergraduate",
        fieldOfStudy: "Computer Science",
      }).success,
    ).toBe(true);

    expect(
      onboardingStepSchemas.skills.safeParse({
        skills: ["React"],
        interests: ["AI"],
      }).success,
    ).toBe(true);

    expect(
      onboardingStepSchemas.goals.safeParse({
        careerGoals: validDraft.careerGoals,
        preferredCategories: ["Fellowship"],
      }).success,
    ).toBe(true);
  });
});

describe("profile completeness", () => {
  it("scores empty, partial, and complete drafts", () => {
    expect(calculateProfileCompleteness({})).toBe(0);
    expect(
      calculateProfileCompleteness({
        displayName: "Ada",
        countryOfResidence: "Cameroon",
      }),
    ).toBe(20);
    expect(calculateProfileCompleteness(validDraft)).toBe(100);
  });
});

describe("formatTimeRemaining", () => {
  it("formats minutes, hours, and days", () => {
    expect(formatTimeRemaining(0)).toBe("Ready now");
    expect(formatTimeRemaining(-1000)).toBe("Ready now");
    expect(formatTimeRemaining(30 * 60 * 1000)).toBe("30m");
    expect(formatTimeRemaining((2 * 60 + 5) * 60 * 1000)).toBe("2h 5m");
    expect(formatTimeRemaining((24 + 2) * 60 * 60 * 1000)).toBe("1d 2h");
  });
});
