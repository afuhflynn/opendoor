export const WATCHED_FIELDS = [
  "title",
  "organization",
  "category",
  "summary",
  "description",
  "locationScope",
  "countries",
  "workModes",
  "fundingType",
  "fundingDetails",
  "benefits",
  "requiredDocuments",
  "educationLevels",
  "fieldsOfStudy",
  "ageMin",
  "ageMax",
  "experienceYearsMin",
  "graduationYearMin",
  "graduationYearMax",
  "nationalityRules",
  "restrictions",
  "deadlineType",
  "deadlineAt",
  "applicationUrl",
  "instructions",
  "status",
] as const;

export type WatchedField = (typeof WATCHED_FIELDS)[number];
export type WatchPatch = Record<string, unknown>;
export type FieldChange = {
  field: string;
  previous?: string;
  current?: string;
  summary: string;
};

export const FIELD_LABELS: Record<string, string> = {
  title: "Title",
  organization: "Organization",
  category: "Category",
  summary: "Summary",
  description: "Description",
  locationScope: "Location scope",
  countries: "Countries",
  workModes: "Work modes",
  fundingType: "Funding type",
  fundingDetails: "Funding details",
  benefits: "Benefits",
  requiredDocuments: "Required documents",
  educationLevels: "Education levels",
  fieldsOfStudy: "Fields of study",
  ageMin: "Minimum age",
  ageMax: "Maximum age",
  experienceYearsMin: "Minimum experience",
  graduationYearMin: "Earliest graduation year",
  graduationYearMax: "Latest graduation year",
  nationalityRules: "Nationality rules",
  restrictions: "Other restrictions",
  deadlineType: "Deadline type",
  deadlineAt: "Deadline",
  applicationUrl: "Application link",
  instructions: "Instructions",
  status: "Status",
  source: "Source page",
};

const ELIGIBILITY = new Set<string>([
  "title",
  "organization",
  "category",
  "countries",
  "locationScope",
  "educationLevels",
  "fieldsOfStudy",
  "ageMin",
  "ageMax",
  "experienceYearsMin",
  "graduationYearMin",
  "graduationYearMax",
  "nationalityRules",
  "restrictions",
]);
const MINOR = new Set<string>(["summary", "description", "instructions"]);

function normalize(value: unknown): unknown {
  if (typeof value === "string") return value.replace(/\s+/g, " ").trim();
  if (Array.isArray(value)) {
    return value
      .map(normalize)
      .sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => [k, normalize(v)]),
    );
  }
  return value ?? null;
}

export function displayValue(
  field: string,
  value: unknown,
): string | undefined {
  if (value === undefined || value === null || value === "") return undefined;
  if (field === "deadlineAt" && typeof value === "number") {
    return new Date(value).toISOString().slice(0, 10);
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return undefined;
    return value
      .map((item) =>
        typeof item === "object" && item !== null
          ? Object.values(item)
              .filter((v) => typeof v === "string")
              .join(": ")
          : String(item),
      )
      .join(", ")
      .slice(0, 2000);
  }
  if (typeof value === "object") {
    const rule = value as { scope?: string; countries?: string[] };
    if (rule.scope) {
      if (rule.scope === "all") return "All nationalities";
      return rule.countries?.length
        ? rule.countries.join(", ")
        : "Not specified";
    }
    return JSON.stringify(value).slice(0, 2000);
  }
  return String(value)
    .replace(/_/g, field === "applicationUrl" ? "_" : " ")
    .slice(0, 2000);
}

export function diffOpportunity(
  previous: Record<string, unknown>,
  next: Record<string, unknown>,
) {
  const changes: FieldChange[] = [];
  const patch: WatchPatch = {};
  for (const field of WATCHED_FIELDS) {
    if (!(field in next)) continue;
    let before = previous[field];
    let after = next[field];
    if (field === "deadlineAt") {
      if (
        typeof before === "number" &&
        typeof after === "number" &&
        new Date(before).toISOString().slice(0, 10) ===
          new Date(after).toISOString().slice(0, 10)
      ) {
        continue;
      }
    }
    if (
      JSON.stringify(normalize(before)) === JSON.stringify(normalize(after))
    ) {
      continue;
    }
    // Treat absent and empty collections as equivalent.
    const a = displayValue(field, before);
    const b = displayValue(field, after);
    if (a === undefined && b === undefined) continue;
    if (
      a !== undefined &&
      b !== undefined &&
      a.toLowerCase() === b.toLowerCase() &&
      field !== "applicationUrl"
    ) {
      continue;
    }
    changes.push({
      field,
      ...(a !== undefined ? { previous: a } : {}),
      ...(b !== undefined ? { current: b } : {}),
      summary:
        (FIELD_LABELS[field] ?? field) +
        " changed from " +
        (a ?? "not stated").slice(0, 180) +
        " to " +
        (b ?? "not stated").slice(0, 180) +
        ".",
    });
    patch[field] = after;
    before = undefined;
    after = undefined;
  }
  return { changes, patch };
}

export function classifyChanges(
  changes: FieldChange[],
  ambiguity: string[] = [],
): {
  classification: "minor" | "meaningful" | "needs_review";
  reasons: string[];
} {
  const reasons = [...ambiguity];
  const meaningful = changes.filter((change) => !MINOR.has(change.field));
  for (const change of meaningful) {
    const label = FIELD_LABELS[change.field] ?? change.field;
    if (ELIGIBILITY.has(change.field)) {
      reasons.push(`${label} changed; verify the opportunity's eligibility.`);
    } else if (change.current === undefined) {
      reasons.push(`${label} is no longer stated in the source.`);
    } else if (change.field === "applicationUrl" && change.previous) {
      try {
        if (
          new URL(change.previous).hostname !== new URL(change.current).hostname
        ) {
          reasons.push("The application link moved to a different website.");
        }
      } catch {
        reasons.push("The application link could not be verified.");
      }
    } else if (
      (change.field === "deadlineType" || change.field === "fundingType") &&
      change.current === "unknown"
    ) {
      reasons.push(`${label} is now unclear.`);
    }
  }
  if (meaningful.length >= 6) {
    reasons.push("Several important fields changed at the same time.");
  }
  if (reasons.length > 0) {
    return {
      classification: "needs_review",
      reasons: Array.from(new Set(reasons)),
    };
  }
  return {
    classification: meaningful.length > 0 ? "meaningful" : "minor",
    reasons: [],
  };
}
