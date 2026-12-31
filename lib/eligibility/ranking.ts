import type { RelevanceResult } from "../contracts/eligibility";
import { calculateProfileCompleteness } from "../profile/completeness";
import { smartTruncate } from "../text";
import type { EligibilityOpportunity, EligibilityProfile } from "./engine";
import {
  educationRank,
  fieldMatches,
  normalizeCategory,
  normalizeCountry,
  normalizeEducationLevel,
  normalizeFunding,
  normalizeText,
  normalizeWorkMode,
  tokenize,
} from "./normalize";

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "that",
  "this",
  "your",
  "you",
  "are",
  "our",
  "will",
  "can",
  "into",
  "over",
  "under",
  "about",
  "have",
  "has",
  "their",
  "they",
  "them",
  "been",
  "being",
  "was",
  "were",
  "who",
  "what",
  "when",
  "where",
  "which",
  "how",
  "all",
  "any",
  "not",
  "but",
  "more",
  "most",
  "also",
  "such",
  "than",
  "then",
  "there",
  "here",
  "its",
  "it",
  "in",
  "on",
  "of",
  "to",
  "a",
  "an",
  "as",
  "at",
  "by",
  "is",
  "be",
  "or",
  "we",
  "us",
]);

export type RankingOpportunity = EligibilityOpportunity & {
  title?: string;
  organization?: string;
  category?: string;
  summary?: string;
  description?: string;
  locationScope?: string;
  countries?: string[];
  workModes?: string[];
  fundingType?: string;
  benefits?: string[];
  fieldsOfStudy?: string[];
  educationLevels?: string[];
};

function meaningfulTokens(text: string | undefined) {
  if (!text) return [];
  return tokenize(text).filter(
    (token) => token.length >= 2 && !STOP_WORDS.has(token),
  );
}

function opportunitySearchBlob(opportunity: RankingOpportunity) {
  return normalizeText(
    [
      opportunity.title,
      opportunity.organization,
      opportunity.summary,
      opportunity.description,
      ...(opportunity.fieldsOfStudy ?? []),
      ...(opportunity.benefits ?? []),
      ...(opportunity.countries ?? []),
    ]
      .filter(Boolean)
      .join(" "),
  );
}

function termMatchesBlob(term: string, blob: string, blobTokens: Set<string>) {
  const normalizedTerm = normalizeText(term);
  if (!normalizedTerm) return false;
  if (normalizedTerm.length <= 4) {
    return blobTokens.has(normalizedTerm);
  }
  if (blob.includes(normalizedTerm)) return true;
  const tokens = meaningfulTokens(normalizedTerm);
  return tokens.length > 0 && tokens.every((token) => blobTokens.has(token));
}

export function scoreRelevance(
  profile: EligibilityProfile,
  opportunity: RankingOpportunity,
): RelevanceResult {
  let score = 0;
  const reasons: string[] = [];
  const blob = opportunitySearchBlob(opportunity);
  const blobTokens = new Set(blob.split(" ").filter(Boolean));

  // Category fit (25)
  const preferredCategories = new Set(
    (profile.preferredCategories ?? []).map(normalizeCategory).filter(Boolean),
  );
  const category = normalizeCategory(opportunity.category);
  if (category && preferredCategories.has(category)) {
    score += 25;
    reasons.push(`Matches your preferred category: ${opportunity.category}`);
  }

  // Location and work mode fit (15 = 8 + 7)
  const preferredLocations = (profile.preferredLocations ?? [])
    .map((location) => normalizeText(location))
    .filter(Boolean);
  const scope = normalizeText(opportunity.locationScope ?? "");
  const opportunityCountries = (opportunity.countries ?? []).map((country) =>
    normalizeCountry(country),
  );
  const preferredCountryKeys = preferredLocations.map((location) =>
    normalizeCountry(location),
  );

  let locationFit = false;
  if (preferredLocations.length > 0) {
    if (scope === "worldwide") {
      locationFit = true;
    } else if (
      preferredLocations.some((location) => location === "africa") &&
      scope === "africa"
    ) {
      locationFit = true;
    } else if (
      preferredLocations.some((location) => location === "cameroon") &&
      scope === "cameroon"
    ) {
      locationFit = true;
    } else if (
      opportunityCountries.some((country) =>
        preferredCountryKeys.includes(country),
      )
    ) {
      locationFit = true;
    }
  }
  if (locationFit) {
    score += 8;
    reasons.push("Location fits your preferences");
  }

  const preferredWorkModes = new Set(
    (profile.preferredWorkModes ?? []).map(normalizeWorkMode).filter(Boolean),
  );
  const opportunityWorkModes = new Set(
    (opportunity.workModes ?? []).map(normalizeWorkMode).filter(Boolean),
  );
  const workModeFit =
    preferredWorkModes.size > 0 &&
    Array.from(opportunityWorkModes).some((mode) =>
      preferredWorkModes.has(mode),
    );
  if (workModeFit) {
    score += 7;
    reasons.push(
      `Work mode fits: ${Array.from(opportunityWorkModes).join(", ")}`,
    );
  }

  // Funding fit (15)
  const preferredFunding = new Set(
    (profile.preferredFunding ?? []).map(normalizeFunding).filter(Boolean),
  );
  const funding = normalizeFunding(opportunity.fundingType);
  if (funding !== "unknown" && preferredFunding.has(funding)) {
    score += 15;
    reasons.push(
      `Funding matches your preference: ${funding.replace(/_/g, " ")}`,
    );
  }

  // Skills/interests overlap (20)
  const profileTerms = Array.from(
    new Set(
      [...(profile.skills ?? []), ...(profile.interests ?? [])].filter(Boolean),
    ),
  );
  const matchedProfileTerms = profileTerms.filter((term) =>
    termMatchesBlob(term, blob, blobTokens),
  );
  if (matchedProfileTerms.length > 0) {
    score += Math.min(20, matchedProfileTerms.length * 5);
    reasons.push(
      `Matches your skills/interests: ${matchedProfileTerms.slice(0, 3).join(", ")}`,
    );
  }

  // Education/field alignment (10 = 6 + 4)
  const fields = opportunity.fieldsOfStudy ?? [];
  if (fields.length === 0) {
    score += 6;
  } else if (
    profile.fieldOfStudy &&
    fieldMatches(profile.fieldOfStudy, fields)
  ) {
    score += 6;
    reasons.push("Your field of study aligns with this opportunity");
  }

  const acceptedLevels = opportunity.educationLevels ?? [];
  if (acceptedLevels.length === 0) {
    score += 4;
  } else {
    const userLevel = normalizeEducationLevel(profile.educationLevel);
    const acceptsAny = acceptedLevels.some((entry) => {
      const text = normalizeText(entry);
      return text === "any" || text === "all" || text === "no restriction";
    });
    const levelFit =
      acceptsAny ||
      (userLevel !== undefined &&
        acceptedLevels.some((entry) => {
          const text = normalizeText(entry);
          const allowsHigher =
            text.includes("or above") || text.includes("or higher");
          const cleaned = text
            .replace(/ or above| or higher/g, "")
            .replace(/\+/g, "")
            .trim();
          const level = normalizeEducationLevel(cleaned);
          if (!level) return false;
          return (
            level === userLevel ||
            (allowsHigher &&
              educationRank(userLevel) >= 0 &&
              educationRank(userLevel) >= educationRank(level))
          );
        }));
    if (levelFit) {
      score += 4;
      reasons.push("Your education level fits");
    }
  }

  // Career / entrepreneurship goal keywords (10)
  const goalTerms = Array.from(
    new Set([
      ...meaningfulTokens(smartTruncate(profile.careerGoals, 6000)),
      ...(profile.entrepreneurshipInterests ?? []).flatMap((interest) =>
        meaningfulTokens(interest),
      ),
    ]),
  );
  const matchedGoalTerms = goalTerms.filter((term) =>
    termMatchesBlob(term, blob, blobTokens),
  );
  if (matchedGoalTerms.length > 0) {
    score += Math.min(10, matchedGoalTerms.length * 2);
    reasons.push(
      `Aligned with your goals: ${matchedGoalTerms.slice(0, 3).join(", ")}`,
    );
  }

  // Profile completeness confidence (5)
  const completeness = calculateProfileCompleteness(profile);
  const completenessPoints = Math.round((completeness / 100) * 5);
  score += completenessPoints;
  if (completeness >= 80) {
    reasons.push(`Profile is ${completeness}% complete`);
  }

  return {
    score: Math.max(0, Math.min(100, Math.round(score))),
    reasons,
  };
}
