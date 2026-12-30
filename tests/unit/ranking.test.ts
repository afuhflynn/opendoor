import { describe, expect, it } from "vitest";
import {
  type RankingOpportunity,
  scoreRelevance,
} from "@/lib/eligibility/ranking";

const restricted: RankingOpportunity = {
  fieldsOfStudy: ["History"],
  educationLevels: ["secondary"],
};

describe("relevance ranking components", () => {
  it("gives an empty profile only the points for unrestricted opportunities", () => {
    expect(scoreRelevance({}, {})).toEqual({ score: 10, reasons: [] });
    expect(scoreRelevance({}, restricted)).toEqual({ score: 0, reasons: [] });
  });

  it("matches normalized category, work mode, and funding aliases", () => {
    const ranking = scoreRelevance(
      {
        preferredCategories: ["Incubators", "accelerator"],
        preferredWorkModes: ["online"],
        preferredFunding: ["Full scholarship"],
      },
      {
        ...restricted,
        category: "accelerator",
        workModes: ["Virtual"],
        fundingType: "fully_funded",
      },
    );
    // 25 category + 7 work mode + 15 funding + 1.5 profile completeness.
    expect(ranking.score).toBe(48);
    expect(ranking.reasons).toEqual([
      "Matches your preferred category: accelerator",
      "Work mode fits: remote",
      "Funding matches your preference: fully funded",
    ]);
  });

  it("does not treat unknown funding as a preference match", () => {
    const ranking = scoreRelevance(
      { preferredFunding: ["unknown"] },
      { ...restricted, fundingType: "unknown" },
    );
    // Only profile completeness contributes to the score.
    expect(ranking).toEqual({ score: 1, reasons: [] });
  });

  it.each<RankingOpportunity>([
    { locationScope: "worldwide" },
    { locationScope: "other", countries: ["Cameroon"] },
  ])("matches location preferences for %j", (location) => {
    const ranking = scoreRelevance(
      { preferredLocations: ["Cameroun"] },
      { ...restricted, ...location },
    );
    expect(ranking.reasons).toContain("Location fits your preferences");
  });

  it("matches regional scopes only for users who expressed a preference", () => {
    const africa = { ...restricted, locationScope: "africa" };
    expect(
      scoreRelevance({ preferredLocations: ["Africa"] }, africa).reasons,
    ).toContain("Location fits your preferences");
    expect(
      scoreRelevance({ preferredLocations: ["Canada"] }, africa).reasons,
    ).not.toContain("Location fits your preferences");
    expect(
      scoreRelevance({}, { ...restricted, locationScope: "worldwide" }).reasons,
    ).not.toContain("Location fits your preferences");
  });

  it("matches short skills as whole words and multiword skills independent of word order", () => {
    const partial = scoreRelevance(
      { skills: ["AI"] },
      { ...restricted, summary: "Training and paid positions" },
    );
    const exact = scoreRelevance(
      { skills: ["AI"] },
      { ...restricted, summary: "Training and AI positions" },
    );
    expect(partial.reasons).toEqual([]);
    expect(exact.score - partial.score).toBe(5);

    const multi = scoreRelevance(
      { skills: ["Machine Learning"] },
      { ...restricted, summary: "Learning with machine systems" },
    );
    expect(multi.reasons).toContain(
      "Matches your skills/interests: Machine Learning",
    );
  });

  it("deduplicates terms and caps skill and goal points", () => {
    const opportunity = {
      ...restricted,
      summary:
        "Python React TypeScript Climate Education Agriculture Robotics Engineering Research Design",
    };
    const single = scoreRelevance({ skills: ["Python"] }, opportunity);
    const duplicate = scoreRelevance(
      { skills: ["Python"], interests: ["Python"] },
      opportunity,
    );
    expect(duplicate.score).toBe(single.score);

    const many = scoreRelevance(
      {
        skills: [
          "Python",
          "React",
          "TypeScript",
          "Climate",
          "Education",
          "Agriculture",
        ],
        careerGoals:
          "Python React TypeScript Climate Education Agriculture robotics",
      },
      opportunity,
    );
    // 20 skill + 10 goal + 0.5 completeness, rounded.
    expect(many.score).toBeGreaterThanOrEqual(30);
    expect(many.score).toBeLessThanOrEqual(31);
  });

  it("awards education points for unrestricted and higher-level requirements", () => {
    expect(
      scoreRelevance({}, { ...restricted, educationLevels: ["Any"] }).reasons,
    ).toContain("Your education level fits");
    expect(
      scoreRelevance(
        { educationLevel: "PhD", fieldOfStudy: "History" },
        { ...restricted, educationLevels: ["undergraduate or higher"] },
      ).reasons,
    ).toEqual([
      "Your field of study aligns with this opportunity",
      "Your education level fits",
    ]);
    expect(
      scoreRelevance(
        { educationLevel: "secondary" },
        { ...restricted, educationLevels: ["undergraduate or higher"] },
      ).reasons,
    ).not.toContain("Your education level fits");
  });

  it("caps a complete matching profile at 100 and is deterministic", () => {
    const profile = {
      countryOfResidence: "Cameroon",
      nationality: "Cameroonian",
      fieldOfStudy: "Computer Science",
      careerGoals: "Build climate technology for rural farming communities",
      skills: ["Python", "React", "TypeScript", "Climate"],
      interests: ["Education"],
      preferredCategories: ["Fellowship"],
      preferredFunding: ["Paid"],
      preferredLocations: ["Cameroon"],
      preferredWorkModes: ["Remote"],
    };
    const opportunity: RankingOpportunity = {
      title: "Climate technology fellowship",
      summary: "Python React TypeScript education rural farming communities",
      category: "fellowship",
      countries: ["Cameroon"],
      workModes: ["remote"],
      fundingType: "paid",
      fieldsOfStudy: ["Computer Science"],
      educationLevels: ["any"],
    };
    const before = structuredClone({ profile, opportunity });
    const ranking = scoreRelevance(profile, opportunity);
    expect(ranking.score).toBe(100);
    expect(scoreRelevance(profile, opportunity)).toEqual(ranking);
    expect({ profile, opportunity }).toEqual(before);
  });
});
