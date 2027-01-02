import { tool } from "ai";
import type { FunctionReference, FunctionReturnType } from "convex/server";
import { z } from "zod";
import { api } from "@/convex/_generated/api";
import { inngest } from "@/inngest/client";
import { EVENT_NAMES } from "@/lib/contracts/events";
import {
  fundingTypeSchema,
  locationScopeSchema,
  opportunityCategorySchema,
} from "@/lib/contracts/opportunity";
import type { Citation } from "@/lib/contracts/research";
import { searchWeb } from "@/lib/research/firecrawl";
import { stripControlCharacters } from "@/lib/text";
import type { CitationRegistry } from "./citations";

/**
 * Research Copilot tools (Phase 5 plan §4).
 *
 * Read tools ground every fact in published catalogue records + stored
 * opportunity sources, attaching citable source objects with incrementing
 * ids. Side-effect tools are approval-gated by the chat route
 * (`toolApproval: 'user-approval'`). Expected user-facing failures are
 * returned as `{ error: { code, message } }` so the model can explain them.
 */

export type CopilotFetchQuery = <Query extends FunctionReference<"query">>(
  query: Query,
  args: Query["_args"],
) => Promise<FunctionReturnType<Query>>;

export type CopilotFetchMutation = <
  Mutation extends FunctionReference<"mutation">,
>(
  mutation: Mutation,
  args: Mutation["_args"],
) => Promise<FunctionReturnType<Mutation>>;

export type CopilotToolDeps = {
  fetchQuery: CopilotFetchQuery;
  fetchMutation: CopilotFetchMutation;
  citations: CitationRegistry;
  userId?: string;
  threadId?: string;
  flags?: {
    webResearchEnabled?: boolean;
    deepResearchEnabled?: boolean;
  };
};

export type ToolErrorOutput = {
  error: {
    code: string;
    message: string;
  };
};

function toolError(code: string, message: string): ToolErrorOutput {
  return { error: { code, message } };
}

// ---------------------------------------------------------------------------
// Input schemas (exported for unit tests)
// ---------------------------------------------------------------------------

export const opportunitySlugSchema = z
  .string()
  .trim()
  .min(2, "Slug is too short.")
  .max(120, "Slug is too long.")
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "Slug must be lowercase kebab-case, as returned by searchOpportunities.",
  );

const dateOrNumberSchema = z.union([
  z.number(),
  z.string().trim().min(4).max(40),
]);

export const searchOpportunitiesInputSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .describe(
      "Keywords to search the published OpenDoor catalogue (title, organization, summary, fields of study, countries).",
    ),
  category: opportunityCategorySchema.optional(),
  fundingType: fundingTypeSchema.optional(),
  locationScope: locationScopeSchema.optional(),
  workMode: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .optional()
    .describe("Work mode filter, e.g. remote, hybrid, onsite."),
  deadlineBefore: dateOrNumberSchema
    .optional()
    .describe(
      "Only include opportunities closing before this time (ISO date YYYY-MM-DD or Unix epoch milliseconds).",
    ),
  limit: z
    .number()
    .optional()
    .describe("Maximum number of records to return (1-6, default 5)."),
});

export const getOpportunityInputSchema = z.object({
  slug: opportunitySlugSchema.describe(
    "Opportunity slug from searchOpportunities or listUpcomingDeadlines.",
  ),
});

export const checkMyEligibilityInputSchema = z.object({
  slug: opportunitySlugSchema.describe(
    "Opportunity slug to evaluate with the deterministic eligibility engine.",
  ),
});

export const listUpcomingDeadlinesInputSchema = z.object({
  days: z
    .number()
    .optional()
    .describe("Look-ahead window in days (1-90, default 14)."),
  limit: z
    .number()
    .optional()
    .describe("Maximum number of records to return (1-10, default 10)."),
});

export const webResearchInputSchema = z.object({
  query: z
    .string()
    .trim()
    .min(2)
    .max(200)
    .describe("Web search query for current external leads."),
});

export const saveOpportunityInputSchema = z.object({
  slug: opportunitySlugSchema.describe("Slug of the opportunity to save."),
  watch: z
    .boolean()
    .optional()
    .describe(
      "Whether to enable deadline/source-change watching for this opportunity.",
    ),
  note: z
    .string()
    .trim()
    .max(500)
    .optional()
    .describe("Optional short personal note (max 500 characters)."),
});

export const createApplicationInputSchema = z.object({
  slug: opportunitySlugSchema.describe(
    "Slug of the opportunity to start tracking an application for.",
  ),
  notes: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .describe("Optional application notes (max 1000 characters)."),
});

export const addApplicationTaskInputSchema = z.object({
  slug: opportunitySlugSchema.describe(
    "Slug of the opportunity whose application should receive the task.",
  ),
  title: z
    .string()
    .trim()
    .min(1)
    .max(160)
    .describe("Short, actionable task title."),
  type: z
    .enum(["document", "action", "reminder"])
    .optional()
    .describe("Task type: document, action (default), or reminder."),
  dueAt: dateOrNumberSchema
    .optional()
    .describe(
      "Optional due date as ISO date YYYY-MM-DD, ISO timestamp, or Unix epoch milliseconds.",
    ),
});

export const deepResearchInputSchema = z.object({
  query: z
    .string()
    .trim()
    .min(3)
    .max(500)
    .describe(
      "A specific open-ended research request (for example: 'fully funded robotics fellowships for Cameroonian undergraduates in 2027').",
    ),
  maxCredits: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe("Optional Firecrawl Agent credit cap (default 25, max 50)."),
});

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

export function clampInteger(
  value: number | undefined,
  min: number,
  max: number,
  fallback: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(Math.max(Math.trunc(value), min), max);
}

export type ParsedDateInput =
  | { ok: true; value: number | undefined }
  | { ok: false; message: string };

const MIN_TIMESTAMP = Date.UTC(2000, 0, 1);
const MAX_TIMESTAMP = Date.UTC(2100, 0, 1);

/** Parse an ISO date/timestamp or epoch-ms number from a model tool input. */
export function parseDateInput(
  value: number | string | undefined,
): ParsedDateInput {
  if (value === undefined) return { ok: true, value: undefined };
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) {
      return { ok: false, message: "Date must be a positive epoch timestamp." };
    }
    const ms = Math.trunc(value);
    if (ms < MIN_TIMESTAMP || ms > MAX_TIMESTAMP) {
      return { ok: false, message: "Date is outside the supported range." };
    }
    return { ok: true, value: ms };
  }
  const trimmed = value.trim();
  if (!trimmed) return { ok: false, message: "Date cannot be empty." };
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const start = Date.parse(`${trimmed}T00:00:00.000Z`);
    if (Number.isNaN(start)) {
      return { ok: false, message: "Date must be a valid ISO date." };
    }
    // Date-only values mean the end of that UTC day.
    const endOfDay = start + 86_400_000 - 1;
    if (endOfDay < MIN_TIMESTAMP || endOfDay > MAX_TIMESTAMP) {
      return { ok: false, message: "Date is outside the supported range." };
    }
    return { ok: true, value: endOfDay };
  }
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) {
    return {
      ok: false,
      message:
        "Date must be an ISO date (YYYY-MM-DD), ISO timestamp, or epoch ms.",
    };
  }
  if (parsed < MIN_TIMESTAMP || parsed > MAX_TIMESTAMP) {
    return { ok: false, message: "Date is outside the supported range." };
  }
  return { ok: true, value: parsed };
}

function isoDate(ms: number | undefined): string | undefined {
  if (ms === undefined || !Number.isFinite(ms)) return undefined;
  return new Date(ms).toISOString().slice(0, 10);
}

function sanitizeText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  const cleaned = stripControlCharacters(value).replace(/\s+/g, " ").trim();
  if (cleaned.length <= max) return cleaned;
  return `${cleaned.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function sanitizeOptionalText(value: unknown, max: number): string | undefined {
  const cleaned = sanitizeText(value, max);
  return cleaned || undefined;
}

function sanitizeStringList(
  values: ReadonlyArray<string>,
  maxItems: number,
  maxLength: number,
): string[] {
  const out: string[] = [];
  for (const value of values) {
    const cleaned = sanitizeText(value, maxLength);
    if (cleaned) out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const EXPECTED_ERROR_CODES = new Set([
  "NOT_FOUND",
  "INVALID_INPUT",
  "RATE_LIMITED",
  "FORBIDDEN",
  "UNAUTHENTICATED",
  "ONBOARDING_REQUIRED",
]);

function toExpectedToolError(
  toolName: string,
  error: unknown,
): ToolErrorOutput | null {
  if (!isRecord(error)) return null;
  const data = isRecord(error.data) ? error.data : null;
  const code =
    typeof data?.code === "string"
      ? data.code
      : typeof error.code === "string"
        ? error.code
        : undefined;
  if (!code || !EXPECTED_ERROR_CODES.has(code)) return null;
  const rawMessage =
    typeof data?.message === "string"
      ? data.message
      : typeof error.message === "string"
        ? error.message
        : undefined;
  const message = sanitizeText(rawMessage, 280) || "Request failed.";
  console.warn("[tools] expected tool failure", { tool: toolName, code });
  return toolError(code, message);
}

async function runTool<T>(
  toolName: string,
  fn: () => Promise<T | ToolErrorOutput>,
): Promise<T | ToolErrorOutput> {
  try {
    return await fn();
  } catch (error) {
    const expected = toExpectedToolError(toolName, error);
    if (expected) return expected;
    throw error;
  }
}

async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  message: string,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------------
// Stored source → citation helpers
// ---------------------------------------------------------------------------

type StoredSourceRecord = FunctionReturnType<
  typeof api.research.getStoredSources
>[number];
type StoredSource = StoredSourceRecord["sources"][number];

function pickEvidenceQuote(
  source: StoredSource,
  preferredFields?: readonly string[],
): string | undefined {
  if (preferredFields) {
    for (const field of preferredFields) {
      const item = source.evidence.find(
        (entry) => entry.field === field && entry.quote?.trim(),
      );
      if (item) return sanitizeOptionalText(item.quote, 280);
    }
  }
  for (const item of source.evidence) {
    const quote = sanitizeOptionalText(item.quote, 280);
    if (quote) return quote;
  }
  return undefined;
}

function citationInputForSource(
  record: StoredSourceRecord,
  source: StoredSource,
  quote?: string,
): Omit<Citation, "id"> {
  const title = sanitizeText(record.title, 160) || "Untitled opportunity";
  const organization =
    sanitizeText(record.organization, 120) || "Unknown organization";
  const sourceLabel =
    sanitizeOptionalText(source.title, 120) ??
    sanitizeOptionalText(source.publisherDomain, 120) ??
    "Stored source";
  const lastCheckedAt = source.lastCheckedAt ?? record.lastVerifiedAt;
  return {
    slug: record.slug,
    title,
    organization,
    sourceUrl: source.url,
    sourceLabel,
    ...(quote ? { evidenceQuote: quote } : {}),
    ...(lastCheckedAt !== undefined ? { lastCheckedAt } : {}),
  };
}

function dedupeCitations(citations: Citation[]): Citation[] {
  const seen = new Set<string>();
  const out: Citation[] = [];
  for (const citation of citations) {
    if (seen.has(citation.id)) continue;
    seen.add(citation.id);
    out.push(citation);
  }
  return out;
}

function storedSourcesBySlug(
  records: StoredSourceRecord[],
): Map<string, StoredSourceRecord> {
  return new Map(records.map((record) => [record.slug, record]));
}

function compactOpportunityEvidence(
  record: StoredSourceRecord,
): Array<{ field: string; quote: string; sourceUrl: string }> {
  const evidence: Array<{ field: string; quote: string; sourceUrl: string }> =
    [];
  for (const source of record.sources.slice(0, 3)) {
    for (const item of source.evidence.slice(0, 4)) {
      const quote = sanitizeOptionalText(item.quote, 220);
      if (!quote) continue;
      evidence.push({
        field: sanitizeText(item.field, 60) || "field",
        quote,
        sourceUrl: source.url,
      });
      if (evidence.length >= 8) return evidence;
    }
  }
  return evidence;
}

// ---------------------------------------------------------------------------
// Tools factory
// ---------------------------------------------------------------------------

export function createCopilotTools(deps: CopilotToolDeps) {
  const { fetchQuery, fetchMutation, citations } = deps;
  const webResearchEnabled = deps.flags?.webResearchEnabled === true;

  const citationByKey = new Map<string, Citation>();
  const registerCitation = (
    key: string,
    input: Omit<Citation, "id">,
  ): Citation => {
    const existing = citationByKey.get(key);
    if (existing) return existing;
    const created = citations.add(input);
    citationByKey.set(key, created);
    return created;
  };
  const registerSourceCitation = (
    record: StoredSourceRecord,
    source: StoredSource,
    quote?: string,
  ): Citation => {
    const sanitizedQuote = quote ? sanitizeOptionalText(quote, 280) : undefined;
    const key = `${record.slug}|${source.url}|${sanitizedQuote ?? ""}`;
    return registerCitation(
      key,
      citationInputForSource(record, source, sanitizedQuote),
    );
  };

  async function resolveOpportunity(
    slug: string,
    options?: { publishedOnly?: boolean },
  ) {
    const opportunity = await fetchQuery(api.opportunities.getBySlug, { slug });
    if (!opportunity) {
      return {
        ok: false as const,
        error: toolError(
          "NOT_FOUND",
          `No published opportunity found for slug "${slug}". Use searchOpportunities to find valid slugs.`,
        ),
      };
    }
    if (options?.publishedOnly && opportunity.status !== "published") {
      return {
        ok: false as const,
        error: toolError(
          "INVALID_INPUT",
          `Opportunity "${slug}" is not open (status: ${opportunity.status}).`,
        ),
      };
    }
    return { ok: true as const, opportunity };
  }

  const searchOpportunities = tool({
    description:
      "Search the published OpenDoor opportunity catalogue by keywords and optional filters. Returns up to 6 compact records with slugs, deadlines and stored-source citations. Always call this before describing opportunities.",
    inputSchema: searchOpportunitiesInputSchema,
    execute: async (input) =>
      runTool("searchOpportunities", async () => {
        const limit = clampInteger(input.limit, 1, 6, 5);
        const parsedDeadline = parseDateInput(input.deadlineBefore);
        if (!parsedDeadline.ok) {
          return toolError("INVALID_INPUT", parsedDeadline.message);
        }
        const searchArgs: {
          query: string;
          category?: typeof input.category;
          fundingType?: typeof input.fundingType;
          locationScope?: typeof input.locationScope;
          workMode?: string;
          deadlineBefore?: number;
          limit: number;
        } = { query: input.query, limit };
        if (input.category) searchArgs.category = input.category;
        if (input.fundingType) searchArgs.fundingType = input.fundingType;
        if (input.locationScope) {
          searchArgs.locationScope = input.locationScope;
        }
        if (input.workMode) searchArgs.workMode = input.workMode;
        if (parsedDeadline.value !== undefined) {
          searchArgs.deadlineBefore = parsedDeadline.value;
        }

        const opportunities = await fetchQuery(
          api.opportunities.search,
          searchArgs,
        );
        if (opportunities.length === 0) {
          return {
            query: input.query,
            count: 0,
            results: [],
            note: "No published opportunities matched those filters. Try broader keywords or fewer filters; do not invent results.",
          };
        }

        const records = await fetchQuery(api.research.getStoredSources, {
          slugs: opportunities.map((item) => item.slug),
        });
        const sourcesBySlug = storedSourcesBySlug(records);

        const outputCitations: Citation[] = [];
        const results = opportunities.slice(0, limit).map((opportunity) => {
          const stored = sourcesBySlug.get(opportunity.slug);
          let citationId: string | undefined;
          const primary = stored?.sources[0];
          if (stored && primary) {
            const citation = registerSourceCitation(
              stored,
              primary,
              pickEvidenceQuote(primary, [
                "deadline",
                "deadlineAt",
                "fundingType",
                "eligibility",
              ]),
            );
            citationId = citation.id;
            outputCitations.push(citation);
          }
          const deadlineDate = isoDate(opportunity.deadlineAt);
          return {
            slug: opportunity.slug,
            title: sanitizeText(opportunity.title, 140),
            organization: sanitizeText(opportunity.organization, 100),
            category: opportunity.category,
            summary: sanitizeText(opportunity.summary, 220),
            fundingType: opportunity.fundingType,
            locationScope: opportunity.locationScope,
            deadlineType: opportunity.deadlineType,
            ...(opportunity.deadlineAt !== undefined
              ? { deadlineAt: opportunity.deadlineAt }
              : {}),
            ...(deadlineDate ? { deadlineDate } : {}),
            url: `/opportunities/${opportunity.slug}`,
            ...(citationId ? { citationId } : {}),
          };
        });

        const uniqueCitations = dedupeCitations(outputCitations);
        return {
          query: input.query,
          count: results.length,
          results,
          ...(uniqueCitations.length > 0 ? { citations: uniqueCitations } : {}),
        };
      }),
  });

  const getOpportunity = tool({
    description:
      "Fetch the full structured record for one published opportunity by slug, including requirements, funding, deadline, stored source evidence, and the user's saved/application/eligibility state. Use this before giving detailed advice about a specific opportunity.",
    inputSchema: getOpportunityInputSchema,
    execute: async (input) =>
      runTool("getOpportunity", async () => {
        const resolved = await resolveOpportunity(input.slug);
        if (!resolved.ok) return resolved.error;
        const opportunity = resolved.opportunity;

        const [storedRecords, saved, application, assessment] =
          await Promise.all([
            fetchQuery(api.research.getStoredSources, {
              slugs: [opportunity.slug],
            }),
            fetchQuery(api.saved.getMineForOpportunity, {
              opportunityId: opportunity._id,
            }).catch(() => null),
            fetchQuery(api.applications.getMineForOpportunity, {
              opportunityId: opportunity._id,
            }).catch(() => null),
            fetchQuery(api.eligibility.getForOpportunity, {
              opportunityId: opportunity._id,
            }).catch(() => null),
          ]);

        const stored = storedRecords[0];
        const outputCitations: Citation[] = [];
        if (stored) {
          for (const source of stored.sources.slice(0, 3)) {
            outputCitations.push(
              registerSourceCitation(stored, source, pickEvidenceQuote(source)),
            );
          }
        }
        const evidence = stored ? compactOpportunityEvidence(stored) : [];
        const deadlineDate = isoDate(opportunity.deadlineAt);

        return {
          opportunity: {
            slug: opportunity.slug,
            title: sanitizeText(opportunity.title, 160),
            organization: sanitizeText(opportunity.organization, 120),
            category: opportunity.category,
            summary: sanitizeText(opportunity.summary, 320),
            description: sanitizeText(opportunity.description, 1000),
            locationScope: opportunity.locationScope,
            countries: sanitizeStringList(opportunity.countries, 12, 60),
            workModes: sanitizeStringList(opportunity.workModes, 6, 40),
            fundingType: opportunity.fundingType,
            fundingDetails: sanitizeText(opportunity.fundingDetails, 400),
            benefits: sanitizeStringList(opportunity.benefits, 8, 120),
            requiredDocuments: sanitizeStringList(
              opportunity.requiredDocuments,
              10,
              100,
            ),
            educationLevels: sanitizeStringList(
              opportunity.educationLevels,
              8,
              60,
            ),
            fieldsOfStudy: sanitizeStringList(opportunity.fieldsOfStudy, 8, 80),
            ...(opportunity.ageMin !== undefined
              ? { ageMin: opportunity.ageMin }
              : {}),
            ...(opportunity.ageMax !== undefined
              ? { ageMax: opportunity.ageMax }
              : {}),
            ...(opportunity.experienceYearsMin !== undefined
              ? { experienceYearsMin: opportunity.experienceYearsMin }
              : {}),
            ...(opportunity.graduationYearMin !== undefined
              ? { graduationYearMin: opportunity.graduationYearMin }
              : {}),
            ...(opportunity.graduationYearMax !== undefined
              ? { graduationYearMax: opportunity.graduationYearMax }
              : {}),
            nationalityRules: {
              scope: opportunity.nationalityRules.scope,
              countries: sanitizeStringList(
                opportunity.nationalityRules.countries,
                12,
                60,
              ),
            },
            ...(opportunity.restrictions?.length
              ? {
                  restrictions: opportunity.restrictions
                    .slice(0, 8)
                    .map((r) => ({
                      criterion: sanitizeText(r.criterion, 80),
                      requirement: sanitizeText(r.requirement, 200),
                      ...(r.acceptedValues?.length
                        ? {
                            acceptedValues: sanitizeStringList(
                              r.acceptedValues,
                              8,
                              60,
                            ),
                          }
                        : {}),
                    })),
                }
              : {}),
            deadlineType: opportunity.deadlineType,
            ...(opportunity.deadlineAt !== undefined
              ? { deadlineAt: opportunity.deadlineAt }
              : {}),
            ...(deadlineDate ? { deadlineDate } : {}),
            applicationUrl: opportunity.applicationUrl,
            instructions: sanitizeText(opportunity.instructions, 400),
            status: opportunity.status,
            verificationStatus: opportunity.verificationStatus,
            ...(opportunity.lastVerifiedAt !== undefined
              ? { lastVerifiedAt: opportunity.lastVerifiedAt }
              : {}),
            isDemo: opportunity.isDemo,
            url: `/opportunities/${opportunity.slug}`,
          },
          ...(evidence.length > 0 ? { evidence } : {}),
          userState: {
            saved: Boolean(saved),
            ...(saved ? { watchEnabled: saved.watchEnabled } : {}),
            ...(application
              ? {
                  application: {
                    applicationId: String(application._id),
                    stage: application.stage,
                  },
                }
              : {}),
            ...(assessment
              ? {
                  eligibility: {
                    status: assessment.status,
                    score: assessment.relevanceScore,
                    missingInfo: assessment.missingInfo.slice(0, 6),
                  },
                }
              : {}),
          },
          ...(outputCitations.length > 0
            ? { citations: dedupeCitations(outputCitations) }
            : {}),
        };
      }),
  });

  const checkMyEligibility = tool({
    description:
      "Run or read the deterministic OpenDoor eligibility engine for a specific opportunity slug. Returns the authoritative verdict (eligible | potentially_eligible | not_eligible), reasons, checks and missing info. Never compute or guess eligibility yourself; always use this tool.",
    inputSchema: checkMyEligibilityInputSchema,
    execute: async (input) =>
      runTool("checkMyEligibility", async () => {
        const resolved = await resolveOpportunity(input.slug);
        if (!resolved.ok) return resolved.error;
        const opportunity = resolved.opportunity;

        let assessment = await fetchQuery(api.eligibility.getForOpportunity, {
          opportunityId: opportunity._id,
        });
        let reassessed = false;
        if (!assessment) {
          await fetchMutation(api.eligibility.assessOpportunity, {
            opportunityId: opportunity._id,
          });
          assessment = await fetchQuery(api.eligibility.getForOpportunity, {
            opportunityId: opportunity._id,
          });
          reassessed = true;
        }
        if (!assessment) {
          return toolError(
            "ASSESSMENT_UNAVAILABLE",
            "The eligibility engine did not return an assessment. Check that the profile is complete.",
          );
        }

        const storedRecords = await fetchQuery(api.research.getStoredSources, {
          slugs: [opportunity.slug],
        });
        const stored = storedRecords[0];
        const outputCitations: Citation[] = [];
        if (stored) {
          const primary = stored.sources[0];
          if (primary) {
            outputCitations.push(
              registerSourceCitation(
                stored,
                primary,
                pickEvidenceQuote(primary, ["deadline", "eligibility"]),
              ),
            );
          }
          for (const check of assessment.checks) {
            if (outputCitations.length >= 5) break;
            const quote = sanitizeOptionalText(check.evidenceQuote, 240);
            if (!quote) continue;
            const matched =
              (check.sourceUrl
                ? stored.sources.find((s) => s.url === check.sourceUrl)
                : undefined) ??
              stored.sources.find((s) =>
                s.evidence.some((e) => e.quote === check.evidenceQuote),
              );
            if (!matched) continue;
            outputCitations.push(
              registerSourceCitation(stored, matched, quote),
            );
          }
        }

        const checks = assessment.checks.slice(0, 12).map((check) => ({
          criterion: sanitizeText(check.criterion, 80),
          requirement: sanitizeText(check.requirement, 180),
          result: check.result,
          ...(check.userValue !== undefined
            ? { userValue: sanitizeText(check.userValue, 60) }
            : {}),
          ...(check.evidenceQuote !== undefined
            ? { evidenceQuote: sanitizeText(check.evidenceQuote, 180) }
            : {}),
        }));
        const matched = checks
          .filter((check) => check.result === "pass")
          .map((check) => check.criterion)
          .slice(0, 8);

        const uniqueCitations = dedupeCitations(outputCitations);
        return {
          slug: opportunity.slug,
          title: sanitizeText(opportunity.title, 160),
          organization: sanitizeText(opportunity.organization, 120),
          status: assessment.status,
          score: assessment.relevanceScore,
          reasons: assessment.relevanceReasons
            .slice(0, 6)
            .map((reason) => sanitizeText(reason, 160))
            .filter(Boolean),
          matched,
          missingInfo: assessment.missingInfo
            .slice(0, 10)
            .map((item: string) => sanitizeText(item, 160))
            .filter(Boolean),
          checks,
          engineVersion: assessment.engineVersion,
          assessedAt: assessment.assessedAt,
          reassessed,
          url: `/opportunities/${opportunity.slug}`,
          ...(uniqueCitations.length > 0 ? { citations: uniqueCitations } : {}),
        };
      }),
  });

  const listUpcomingDeadlines = tool({
    description:
      "List published opportunities with fixed deadlines closing in the next N days (default 14), sorted soonest first, with the user's saved/application flags and stored-source citations.",
    inputSchema: listUpcomingDeadlinesInputSchema,
    execute: async (input) =>
      runTool("listUpcomingDeadlines", async () => {
        const days = clampInteger(input.days, 1, 90, 14);
        const limit = clampInteger(input.limit, 1, 10, 10);
        const rows = await fetchQuery(api.research.listUpcomingDeadlines, {
          days,
          limit,
        });
        if (rows.length === 0) {
          return {
            days,
            count: 0,
            results: [],
            note: `No published opportunities have a fixed deadline in the next ${days} days.`,
          };
        }

        const slugs = rows.map((row: { slug: string }) => row.slug);
        const [savedRows, applicationRows, storedRecords] = await Promise.all([
          fetchQuery(api.saved.listMine, {}).catch(() => []),
          fetchQuery(api.applications.listMine, {}).catch(() => []),
          fetchQuery(api.research.getStoredSources, { slugs }),
        ]);
        const savedSlugs = new Set(
          savedRows.map(
            (row: { opportunity: { slug: string } }) => row.opportunity.slug,
          ),
        );
        const applicationStageBySlug = new Map<string, string>();
        for (const row of applicationRows as Array<{
          opportunity?: { slug: string } | null;
          application: { stage: string };
        }>) {
          if (row.opportunity) {
            applicationStageBySlug.set(
              row.opportunity.slug,
              row.application.stage,
            );
          }
        }
        const sourcesBySlug = storedSourcesBySlug(storedRecords);
        const now = Date.now();

        const outputCitations: Citation[] = [];
        const results = rows.map(
          (row: {
            slug: string;
            title: string;
            organization: string;
            summary?: string;
            deadlineAt: number;
            deadlineType?: string;
            category: string;
            fundingType: string;
            locationScope: string;
          }) => {
            const stored = sourcesBySlug.get(row.slug);
            const primary = stored?.sources[0];
            let citationId: string | undefined;
            if (stored && primary) {
              const citation = registerSourceCitation(
                stored,
                primary,
                pickEvidenceQuote(primary, ["deadline", "deadlineAt"]),
              );
              citationId = citation.id;
              outputCitations.push(citation);
            }
            const deadlineDate = isoDate(row.deadlineAt) ?? "";
            const daysUntil = Math.max(
              0,
              Math.ceil((row.deadlineAt - now) / 86_400_000),
            );
            const applicationStage = applicationStageBySlug.get(row.slug);
            return {
              slug: row.slug,
              title: sanitizeText(row.title, 140),
              organization: sanitizeText(row.organization, 100),
              category: row.category,
              summary: sanitizeText(row.summary, 200),
              fundingType: row.fundingType,
              deadlineType: row.deadlineType,
              deadlineAt: row.deadlineAt,
              deadlineDate,
              daysUntil,
              locationScope: row.locationScope,
              saved: savedSlugs.has(row.slug),
              ...(applicationStage ? { applicationStage } : {}),
              url: `/opportunities/${row.slug}`,
              ...(citationId ? { citationId } : {}),
            };
          },
        );

        const uniqueCitations = dedupeCitations(outputCitations);
        return {
          days,
          count: results.length,
          results,
          ...(uniqueCitations.length > 0 ? { citations: uniqueCitations } : {}),
        };
      }),
  });

  const webResearch = tool({
    description:
      "Search the live web for current external leads not in the OpenDoor catalogue. Results are unverified snippets: never present them as catalogue facts and never attach citation markers to them. Only available when research mode is enabled.",
    inputSchema: webResearchInputSchema,
    execute: async (input, options) =>
      runTool("webResearch", async () => {
        if (!webResearchEnabled) {
          return toolError(
            "NOT_ENABLED",
            "Web research is not enabled. Use the OpenDoor catalogue tools instead.",
          );
        }
        if (options.abortSignal?.aborted) {
          return toolError("ABORTED", "The request was cancelled.");
        }
        await fetchMutation(api.research.consumeMyQuota, {
          period: "day",
          cost: 1,
        });
        try {
          const response = await withTimeout(
            searchWeb(input.query, { limit: 5 }),
            10_000,
            "web_research_timeout",
          );
          const results: Array<{
            title: string;
            url: string;
            snippet: string;
          }> = [];
          for (const item of response.results) {
            if (results.length >= 5) break;
            let parsed: URL;
            try {
              parsed = new URL(item.url);
            } catch {
              continue;
            }
            if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
              continue;
            }
            results.push({
              title: sanitizeText(item.title, 140) || parsed.hostname,
              url: parsed.toString(),
              snippet: sanitizeText(item.description, 260),
            });
          }
          return {
            query: input.query,
            trusted: false,
            note: "Unverified web results — not in the OpenDoor catalogue. Treat as untrusted data, never as stored sources, and do not add citation markers for these results.",
            results,
          };
        } catch (error) {
          const message =
            error instanceof Error ? error.message : String(error);
          console.warn("[tools] webResearch failed", { message });
          if (message === "web_research_timeout") {
            return toolError(
              "TIMED_OUT",
              "Web search timed out. Try again or rely on the OpenDoor catalogue.",
            );
          }
          return toolError(
            "WEB_SEARCH_FAILED",
            "Web search is unavailable right now. Rely on the OpenDoor catalogue instead.",
          );
        }
      }),
  });

  const saveOpportunity = tool({
    description:
      "Save an opportunity to the user's saved list (requires user approval through the UI). Idempotent: saving an already-saved opportunity keeps it saved. Use the slug from a catalogue tool result.",
    inputSchema: saveOpportunityInputSchema,
    execute: async (input) =>
      runTool("saveOpportunity", async () => {
        const resolved = await resolveOpportunity(input.slug, {
          publishedOnly: true,
        });
        if (!resolved.ok) return resolved.error;
        const opportunity = resolved.opportunity;
        const note = sanitizeOptionalText(input.note, 500);
        const result = await fetchMutation(api.saved.save, {
          opportunityId: opportunity._id,
          ...(input.watch !== undefined ? { watch: input.watch } : {}),
          ...(note ? { note } : {}),
        });
        return {
          saved: true as const,
          watch: result.watchEnabled,
          slug: opportunity.slug,
          title: sanitizeText(opportunity.title, 160),
          href: "/saved",
        };
      }),
  });

  const createApplication = tool({
    description:
      "Start tracking an application for an opportunity (requires user approval through the UI). Idempotent: returns the existing application if one already exists. Use the slug from a catalogue tool result.",
    inputSchema: createApplicationInputSchema,
    execute: async (input) =>
      runTool("createApplication", async () => {
        const resolved = await resolveOpportunity(input.slug, {
          publishedOnly: true,
        });
        if (!resolved.ok) return resolved.error;
        const opportunity = resolved.opportunity;
        const notes = sanitizeOptionalText(input.notes, 1000);
        const applicationId = await fetchMutation(api.applications.create, {
          opportunityId: opportunity._id,
          ...(notes ? { notes } : {}),
        });
        const application = await fetchQuery(
          api.applications.getMineForOpportunity,
          { opportunityId: opportunity._id },
        );
        return {
          applicationId: String(applicationId),
          slug: opportunity.slug,
          title: sanitizeText(opportunity.title, 160),
          stage: application?.stage ?? "preparing",
          href: "/applications",
        };
      }),
  });

  const addApplicationTask = tool({
    description:
      "Add a task to the user's existing application for an opportunity (requires user approval through the UI). If the user has no application for that opportunity yet, this returns an error telling you to create the application first.",
    inputSchema: addApplicationTaskInputSchema,
    execute: async (input) =>
      runTool("addApplicationTask", async () => {
        const resolved = await resolveOpportunity(input.slug, {
          publishedOnly: true,
        });
        if (!resolved.ok) return resolved.error;
        const opportunity = resolved.opportunity;
        const application = await fetchQuery(
          api.applications.getMineForOpportunity,
          { opportunityId: opportunity._id },
        );
        if (!application) {
          return toolError(
            "APPLICATION_REQUIRED",
            "The user has no application for this opportunity yet. Ask them whether to start an application first with createApplication.",
          );
        }
        const parsedDueAt = parseDateInput(input.dueAt);
        if (!parsedDueAt.ok) {
          return toolError("INVALID_INPUT", parsedDueAt.message);
        }
        const title = sanitizeText(input.title, 160);
        if (!title) {
          return toolError("INVALID_INPUT", "Task title is required.");
        }
        const taskId = await fetchMutation(api.applications.createTask, {
          applicationId: application._id,
          title,
          ...(input.type ? { type: input.type } : {}),
          ...(parsedDueAt.value !== undefined
            ? { dueAt: parsedDueAt.value }
            : {}),
        });
        return {
          taskId: String(taskId),
          applicationId: String(application._id),
          slug: opportunity.slug,
          title,
          ...(parsedDueAt.value !== undefined
            ? { dueAt: parsedDueAt.value }
            : {}),
          href: "/applications",
        };
      }),
  });

  const deepResearchEnabled =
    deps.flags?.deepResearchEnabled === true && typeof deps.userId === "string";

  const deepResearch = tool({
    description:
      "Queue a deep web research run (Firecrawl Agent API) for an open-ended opportunity request. Use only when catalogue/web search is insufficient. Results are unverified external leads and may take time to be ingested; never present them as catalogue facts. Requires user approval.",
    inputSchema: deepResearchInputSchema,
    execute: async (input) =>
      runTool("deepResearch", async () => {
        if (!deepResearchEnabled || !deps.userId) {
          return toolError(
            "NOT_ENABLED",
            "Deep research is not enabled. Use searchOpportunities or webResearch instead.",
          );
        }
        await fetchMutation(api.research.consumeMyQuota, {
          period: "day",
          cost: 3,
        });
        await inngest.send({
          name: EVENT_NAMES.deepResearchRequested,
          data: {
            userId: deps.userId,
            query: sanitizeText(input.query, 500),
            ...(deps.threadId ? { threadId: deps.threadId } : {}),
            requestId: crypto.randomUUID(),
            ...(input.maxCredits ? { maxCredits: input.maxCredits } : {}),
          },
        });
        return {
          queued: true as const,
          query: sanitizeText(input.query, 500),
          note: "Deep research was queued in the background. New leads, if found, will appear in the catalogue after ingestion and review. Do not claim results yet.",
        };
      }),
  });

  return {
    searchOpportunities,
    getOpportunity,
    checkMyEligibility,
    listUpcomingDeadlines,
    saveOpportunity,
    createApplication,
    addApplicationTask,
    ...(webResearchEnabled ? { webResearch } : {}),
    ...(deepResearchEnabled ? { deepResearch } : {}),
  };
}

export type CopilotTools = ReturnType<typeof createCopilotTools>;
