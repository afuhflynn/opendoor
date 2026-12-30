import type { RawExtraction } from "@/lib/ai/extract-schema";
import {
  type ExtractedOpportunity,
  extractedOpportunitySchema,
} from "@/lib/contracts/ai";
import type {
  DeadlineType,
  FundingType,
  LocationScope,
  OpportunityCategory,
} from "@/lib/contracts/opportunity";
import {
  isAfricanCountry,
  normalizeCategory,
  normalizeCountry,
  normalizeEducationLevel,
  normalizeFunding,
  normalizeWorkMode,
  parseDate,
} from "@/lib/eligibility/normalize";

/**
 * Deterministic validation + normalization of AI extraction output
 * (BUILD_PLAN §5.4, §10.2). The model proposes; this module disposes.
 */

export type ValidationDecision = "published" | "needs_review";

export type ValidationOutcome = {
  /** Null when the extracted object fails the strict contract entirely. */
  opportunity: ExtractedOpportunity | null;
  decision: ValidationDecision;
  /** Human-readable reasons (shown to reviewers and stored on the job). */
  reasons: string[];
  missingEvidence: string[];
};

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const CATEGORIES = new Set([
  "scholarship",
  "fellowship",
  "grant",
  "internship",
  "hackathon",
  "accelerator",
  "competition",
  "conference",
  "job",
  "other",
]);

const FUNDING = new Set([
  "fully_funded",
  "partially_funded",
  "paid",
  "unpaid",
  "unknown",
]);

const DEADLINE_KINDS = new Set(["fixed", "rolling", "open", "unknown"]);

function asCategory(value: string): OpportunityCategory {
  const normalized = normalizeCategory(value);
  return CATEGORIES.has(normalized)
    ? (normalized as OpportunityCategory)
    : "other";
}

function asFunding(value: string): FundingType {
  const normalized = normalizeFunding(value);
  return FUNDING.has(normalized) ? (normalized as FundingType) : "unknown";
}

function asDeadlineKind(value: string): DeadlineType {
  return DEADLINE_KINDS.has(value) ? (value as DeadlineType) : "unknown";
}

function deriveLocationScope(
  scope: string,
  countries: string[],
): LocationScope {
  if (scope === "all") return "worldwide";
  const normalized = countries
    .map((country) => normalizeCountry(country))
    .filter(Boolean);
  if (normalized.length === 0) return "other";
  if (normalized.length === 1 && normalized[0] === "cameroon") {
    return "cameroon";
  }
  if (normalized.every((country) => isAfricanCountry(country))) {
    return "africa";
  }
  return "other";
}

function isValidHttpUrl(value: string | undefined): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

const CRITICAL_EVIDENCE_GROUPS: Array<{ key: string; pattern: RegExp }> = [
  { key: "deadline", pattern: /deadline|closing|closes|due|submission date/i },
  {
    key: "eligibility",
    pattern:
      /nation|citizen|residen|eligib|age|education|degree|enrolled|field of study|experience|requirement/i,
  },
];

export function findMissingCriticalEvidence(
  evidence: Array<{ field: string; quote: string }>,
): string[] {
  const haystack = evidence
    .map((item) => `${item.field} ${item.quote}`)
    .join(" \n ");
  return CRITICAL_EVIDENCE_GROUPS.filter(
    (group) => !group.pattern.test(haystack),
  ).map((group) => group.key);
}

export function validateExtraction(
  raw: RawExtraction,
  sourceUrl: string,
): ValidationOutcome {
  const reasons: string[] = [];

  const countries = [
    ...new Set(
      [...(raw.eligibleCountries?.countries ?? []), ...raw.countries]
        .map((country) => normalizeCountry(country))
        .filter(Boolean),
    ),
  ];

  const nationalityScope =
    raw.eligibleCountries?.scope === "all" ||
    raw.eligibleCountries?.scope === "list"
      ? raw.eligibleCountries.scope
      : "unknown";

  const locationScope = deriveLocationScope(nationalityScope, countries);

  const workModes = [
    ...new Set(
      raw.workModes
        .map((mode) => normalizeWorkMode(mode))
        .filter((mode) => mode.length > 0),
    ),
  ];

  const educationLevels = [
    ...new Set(
      raw.educationLevels
        .map((level) => normalizeEducationLevel(level))
        .filter((level): level is NonNullable<typeof level> => Boolean(level)),
    ),
  ];

  const fieldsOfStudy = [
    ...new Set(
      raw.fieldsOfStudy
        .map((field) => field.trim())
        .filter((field) => field.length > 0),
    ),
  ];

  let deadlineKind = asDeadlineKind(raw.deadline.kind);
  let deadlineAt: number | undefined;
  const parsedDeadline = parseDate(raw.deadline.date);
  if (deadlineKind === "fixed") {
    deadlineAt = parsedDeadline;
    if (deadlineAt === undefined) {
      deadlineKind = "unknown";
      reasons.push(
        "A fixed deadline was stated but its date could not be parsed.",
      );
    }
  } else if (parsedDeadline !== undefined && deadlineKind === "unknown") {
    // The model found a concrete calendar date but mislabeled the kind;
    // trust the explicit date over the label.
    deadlineKind = "fixed";
    deadlineAt = parsedDeadline;
  }

  const applicationUrl = isValidHttpUrl(raw.applicationUrl)
    ? raw.applicationUrl
    : sourceUrl;
  if (!isValidHttpUrl(raw.applicationUrl)) {
    reasons.push(
      "No valid application URL was extracted; using the source page URL.",
    );
  }

  const evidence = raw.evidence
    .filter((item) => item.quote.trim().length > 0)
    .map((item) => ({
      field: item.field,
      value: item.value,
      quote: item.quote,
      sourceUrl: isValidHttpUrl(item.sourceUrl) ? item.sourceUrl : sourceUrl,
    }));

  const missingEvidence = findMissingCriticalEvidence(evidence);
  if (missingEvidence.includes("deadline")) {
    reasons.push("Missing evidence quote for the deadline.");
  }
  if (missingEvidence.includes("eligibility")) {
    reasons.push("Missing evidence quote for eligibility requirements.");
  }

  for (const ambiguity of raw.ambiguities) {
    reasons.push(`Ambiguity — ${ambiguity.field}: ${ambiguity.note}`);
  }

  const slugBase = slugify(raw.title);
  const orgSlug = slugify(raw.organization).slice(0, 30);
  const slug = `${slugBase}-${orgSlug}`.slice(0, 120).replace(/-+$/g, "");

  const candidate = {
    slug,
    title: raw.title.trim(),
    organization: raw.organization.trim(),
    category: asCategory(raw.category),
    summary: raw.summary.trim(),
    description: raw.description.trim(),
    locationScope,
    countries,
    workModes,
    fundingType: asFunding(raw.fundingType),
    fundingDetails: raw.fundingDetails.trim(),
    benefits: raw.benefits.map((item) => item.trim()).filter(Boolean),
    requiredDocuments: raw.requiredDocuments
      .map((item) => item.trim())
      .filter(Boolean),
    educationLevels,
    fieldsOfStudy,
    ageMin: raw.ageMin,
    ageMax: raw.ageMax,
    experienceYearsMin: raw.experienceYearsMin,
    graduationYearMin: raw.graduationYearMin,
    graduationYearMax: raw.graduationYearMax,
    nationalityRules: { scope: nationalityScope, countries },
    deadlineType: deadlineKind,
    deadlineAt,
    applicationUrl,
    instructions: raw.instructions.trim(),
    evidence,
    ambiguities: raw.ambiguities,
  };

  const parsed = extractedOpportunitySchema.safeParse(candidate);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .slice(0, 6)
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`);
    return {
      opportunity: null,
      decision: "needs_review",
      reasons: [`Schema validation failed: ${issues.join("; ")}`],
      missingEvidence,
    };
  }

  const decision: ValidationDecision =
    missingEvidence.length > 0 ||
    parsed.data.deadlineType === "unknown" ||
    raw.ambiguities.length > 2
      ? "needs_review"
      : "published";

  return {
    opportunity: parsed.data,
    decision,
    reasons,
    missingEvidence,
  };
}
