import type {
  EligibilityCheck,
  EligibilityCheckResult,
  EligibilityResult,
  EligibilityStatus,
} from "../contracts/eligibility";
import {
  calculateAge,
  countriesMatch,
  educationRank,
  fieldMatches,
  isAfricanCountry,
  normalizeCountry,
  normalizeEducationLevel,
  normalizeText,
  parseDate,
} from "./normalize";

export const ENGINE_VERSION = "1.0.0";

export type EligibilityProfile = {
  nationality?: string;
  countryOfResidence?: string;
  dateOfBirth?: string;
  educationLevel?: string;
  fieldOfStudy?: string;
  graduationYear?: number;
  experienceYears?: number;
  skills?: string[];
  interests?: string[];
  headline?: string;
  careerGoals?: string;
  entrepreneurshipInterests?: string[];
  preferredCategories?: string[];
  preferredFunding?: string[];
  preferredLocations?: string[];
  preferredWorkModes?: string[];
};

export type EligibilityOpportunity = {
  nationalityRules?: {
    scope: "all" | "list" | "unknown";
    countries: string[];
  };
  ageMin?: number;
  ageMax?: number;
  educationLevels?: string[];
  fieldsOfStudy?: string[];
  graduationYearMin?: number;
  graduationYearMax?: number;
  experienceYearsMin?: number;
  restrictions?: {
    criterion: string;
    requirement: string;
    acceptedValues?: string[];
  }[];
  deadlineType?: string;
  deadlineAt?: number;
};

type ParsedEducationRequirement = {
  level: NonNullable<ReturnType<typeof normalizeEducationLevel>>;
  allowsHigher: boolean;
};

function parseEducationRequirements(accepted: readonly string[]) {
  const parsed: ParsedEducationRequirement[] = [];
  let acceptsAny = false;
  for (const entry of accepted) {
    const text = normalizeText(entry);
    if (!text) continue;
    if (text === "any" || text === "all" || text === "no restriction") {
      acceptsAny = true;
      continue;
    }
    const allowsHigher =
      text.includes("or above") ||
      text.includes("or higher") ||
      text.endsWith(" plus");
    const cleaned = text
      .replace(/ or above| or higher/g, "")
      .replace(/\+/g, "")
      .replace(/ plus$/g, "")
      .trim();
    const level = normalizeEducationLevel(cleaned);
    if (level) parsed.push({ level, allowsHigher });
  }
  return { parsed, acceptsAny };
}

function checkNationality(
  profile: EligibilityProfile,
  opportunity: EligibilityOpportunity,
): { check: EligibilityCheck; missing?: string } {
  const rules = opportunity.nationalityRules;
  const userNationality = profile.nationality?.trim();
  const userResidence = profile.countryOfResidence?.trim();
  const userValue = [userNationality, userResidence]
    .filter(Boolean)
    .join(" / ");

  if (!rules || rules.scope === "unknown") {
    return {
      check: {
        criterion: "Nationality",
        requirement:
          rules?.countries.length && rules.countries.length > 0
            ? `Eligibility rule unclear (listed: ${rules.countries.join(", ")})`
            : "Nationality eligibility rule not confirmed",
        userValue: userValue || undefined,
        result: "unknown",
      },
      missing: "Confirm nationality/residence eligibility on the official page",
    };
  }

  if (rules.scope === "all") {
    return {
      check: {
        criterion: "Nationality",
        requirement: "Open to all nationalities",
        userValue: userValue || undefined,
        result: "pass",
      },
    };
  }

  const requirement = `Open to: ${rules.countries.join(", ") || "listed nationalities"}`;
  if (!userNationality && !userResidence) {
    return {
      check: {
        criterion: "Nationality",
        requirement,
        result: "unknown",
      },
      missing: "Add your nationality and country of residence",
    };
  }

  const acceptsGlobal = rules.countries.some((country) => {
    const key = normalizeText(country);
    return ["all", "any", "worldwide", "global", "international"].includes(key);
  });
  const acceptsAfrica = rules.countries.some((country) =>
    ["africa", "african", "african union", "sub saharan africa"].includes(
      normalizeText(country),
    ),
  );
  const matches = rules.countries.some(
    (country) =>
      countriesMatch(country, userNationality) ||
      countriesMatch(country, userResidence),
  );
  const africaMatch =
    acceptsAfrica &&
    (isAfricanCountry(normalizeCountry(userNationality)) ||
      isAfricanCountry(normalizeCountry(userResidence)));

  return {
    check: {
      criterion: "Nationality",
      requirement,
      userValue: userValue || undefined,
      result: acceptsGlobal || matches || africaMatch ? "pass" : "fail",
    },
  };
}

function checkAge(
  profile: EligibilityProfile,
  opportunity: EligibilityOpportunity,
  now: number,
): { check?: EligibilityCheck; missing?: string } {
  const { ageMin, ageMax } = opportunity;
  if (ageMin === undefined && ageMax === undefined) return {};

  const parts: string[] = [];
  if (ageMin !== undefined) parts.push(`at least ${ageMin}`);
  if (ageMax !== undefined) parts.push(`at most ${ageMax}`);
  const requirement = `Age ${parts.join(" and ")}`;
  const referenceDate =
    opportunity.deadlineAt !== undefined &&
    parseDate(opportunity.deadlineAt) !== undefined
      ? opportunity.deadlineAt
      : now;
  const age = calculateAge(profile.dateOfBirth, referenceDate);

  if (age === undefined) {
    return {
      check: {
        criterion: "Age",
        requirement,
        result: "unknown",
      },
      missing: "Add your date of birth to check age requirements",
    };
  }

  const passes =
    (ageMin === undefined || age >= ageMin) &&
    (ageMax === undefined || age <= ageMax);
  return {
    check: {
      criterion: "Age",
      requirement,
      userValue: `${age} years old at deadline`,
      result: passes ? "pass" : "fail",
    },
  };
}

function checkEducation(
  profile: EligibilityProfile,
  opportunity: EligibilityOpportunity,
): { check?: EligibilityCheck; missing?: string } {
  const accepted = opportunity.educationLevels ?? [];
  if (accepted.length === 0) return {};

  const requirement = `Education level: ${accepted.join(", ")}`;
  const { parsed, acceptsAny } = parseEducationRequirements(accepted);
  const userLevel = normalizeEducationLevel(profile.educationLevel);

  if (!userLevel && !acceptsAny) {
    return {
      check: {
        criterion: "Education level",
        requirement,
        result: "unknown",
      },
      missing: "Add your education level",
    };
  }
  if (acceptsAny) {
    return {
      check: {
        criterion: "Education level",
        requirement,
        userValue: profile.educationLevel,
        result: "pass",
      },
    };
  }
  if (parsed.length === 0) {
    return {
      check: {
        criterion: "Education level",
        requirement,
        userValue: profile.educationLevel,
        result: "unknown",
      },
      missing: "Confirm accepted education levels on the official page",
    };
  }
  if (!userLevel) {
    return {
      check: {
        criterion: "Education level",
        requirement,
        result: "unknown",
      },
      missing: "Add your education level",
    };
  }

  const userRank = educationRank(userLevel);
  const passes = parsed.some(
    ({ level, allowsHigher }) =>
      level === userLevel ||
      (allowsHigher && userRank >= 0 && userRank >= educationRank(level)),
  );
  return {
    check: {
      criterion: "Education level",
      requirement,
      userValue: userLevel,
      result: passes ? "pass" : "fail",
    },
  };
}

function checkFieldOfStudy(
  profile: EligibilityProfile,
  opportunity: EligibilityOpportunity,
): { check?: EligibilityCheck; missing?: string } {
  const accepted = opportunity.fieldsOfStudy ?? [];
  if (accepted.length === 0) return {};

  const requirement = `Field of study: ${accepted.join(", ")}`;
  if (!profile.fieldOfStudy?.trim()) {
    return {
      check: {
        criterion: "Field of study",
        requirement,
        result: "unknown",
      },
      missing: "Add your field of study",
    };
  }
  const passes = fieldMatches(profile.fieldOfStudy, accepted);
  return {
    check: {
      criterion: "Field of study",
      requirement,
      userValue: profile.fieldOfStudy,
      result: passes ? "pass" : "fail",
    },
  };
}

function checkGraduationYear(
  profile: EligibilityProfile,
  opportunity: EligibilityOpportunity,
): { check?: EligibilityCheck; missing?: string } {
  const { graduationYearMin, graduationYearMax } = opportunity;
  if (graduationYearMin === undefined && graduationYearMax === undefined) {
    return {};
  }

  const parts: string[] = [];
  if (graduationYearMin !== undefined) parts.push(`from ${graduationYearMin}`);
  if (graduationYearMax !== undefined) parts.push(`by ${graduationYearMax}`);
  const requirement = `Graduation year ${parts.join(" ")}`;
  if (profile.graduationYear === undefined) {
    return {
      check: {
        criterion: "Graduation year",
        requirement,
        result: "unknown",
      },
      missing: "Add your graduation year",
    };
  }
  const passes =
    (graduationYearMin === undefined ||
      profile.graduationYear >= graduationYearMin) &&
    (graduationYearMax === undefined ||
      profile.graduationYear <= graduationYearMax);
  return {
    check: {
      criterion: "Graduation year",
      requirement,
      userValue: String(profile.graduationYear),
      result: passes ? "pass" : "fail",
    },
  };
}

function checkExperience(
  profile: EligibilityProfile,
  opportunity: EligibilityOpportunity,
): { check?: EligibilityCheck; missing?: string } {
  if (opportunity.experienceYearsMin === undefined) return {};
  const requirement = `At least ${opportunity.experienceYearsMin} years of experience`;
  if (profile.experienceYears === undefined) {
    return {
      check: {
        criterion: "Work experience",
        requirement,
        result: "unknown",
      },
      missing: "Add your years of experience",
    };
  }
  return {
    check: {
      criterion: "Work experience",
      requirement,
      userValue: `${profile.experienceYears} years`,
      result:
        profile.experienceYears >= opportunity.experienceYearsMin
          ? "pass"
          : "fail",
    },
  };
}

function checkDeadline(
  opportunity: EligibilityOpportunity,
  now: number,
): EligibilityCheck | undefined {
  if (opportunity.deadlineAt === undefined) return undefined;
  const deadline = parseDate(opportunity.deadlineAt);
  if (deadline === undefined) return undefined;
  const passed = deadline < now;
  return {
    criterion: "Deadline",
    requirement: passed
      ? `Deadline passed on ${new Date(deadline).toISOString().slice(0, 10)}`
      : `Apply by ${new Date(deadline).toISOString().slice(0, 10)}`,
    result: passed ? "fail" : "pass",
  };
}

const RESULT_ORDER: Record<EligibilityCheckResult, number> = {
  fail: 0,
  unknown: 1,
  pass: 2,
};

function sortChecks(checks: EligibilityCheck[]) {
  return checks
    .map((check, index) => ({ check, index }))
    .sort(
      (a, b) =>
        RESULT_ORDER[a.check.result] - RESULT_ORDER[b.check.result] ||
        a.index - b.index,
    )
    .map(({ check }) => check);
}

export function evaluateEligibility(
  profile: EligibilityProfile,
  opportunity: EligibilityOpportunity,
  now: number = Date.now(),
): EligibilityResult {
  const checks: EligibilityCheck[] = [];
  const missingInfo: string[] = [];

  const nationality = checkNationality(profile, opportunity);
  checks.push(nationality.check);
  if (nationality.missing) missingInfo.push(nationality.missing);

  const age = checkAge(profile, opportunity, now);
  if (age.check) checks.push(age.check);
  if (age.missing) missingInfo.push(age.missing);

  const education = checkEducation(profile, opportunity);
  if (education.check) checks.push(education.check);
  if (education.missing) missingInfo.push(education.missing);

  const field = checkFieldOfStudy(profile, opportunity);
  if (field.check) checks.push(field.check);
  if (field.missing) missingInfo.push(field.missing);

  const graduation = checkGraduationYear(profile, opportunity);
  if (graduation.check) checks.push(graduation.check);
  if (graduation.missing) missingInfo.push(graduation.missing);

  const experience = checkExperience(profile, opportunity);
  if (experience.check) checks.push(experience.check);
  if (experience.missing) missingInfo.push(experience.missing);

  const deadline = checkDeadline(opportunity, now);
  if (deadline) checks.push(deadline);

  for (const restriction of opportunity.restrictions ?? []) {
    checks.push({
      criterion: restriction.criterion,
      requirement: restriction.requirement,
      result: "unknown",
    });
    missingInfo.push(
      `Verify restriction: ${restriction.criterion} — ${restriction.requirement}`,
    );
  }

  const sorted = sortChecks(checks);
  let status: EligibilityStatus = "eligible";
  if (sorted.some((check) => check.result === "fail")) {
    status = "not_eligible";
  } else if (sorted.some((check) => check.result === "unknown")) {
    status = "potentially_eligible";
  }

  return {
    status,
    checks: sorted,
    missingInfo: Array.from(new Set(missingInfo)),
    engineVersion: ENGINE_VERSION,
  };
}
