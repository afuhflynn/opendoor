import { Firecrawl } from "firecrawl";
import { z } from "zod";
import { hashContent } from "./hash";

/**
 * Firecrawl research wrapper (BUILD_PLAN §10).
 *
 * - One lazy client singleton from FIRECRAWL_API_KEY.
 * - Every response is normalized through Zod; SDK shapes are treated as
 *   untrusted third-party JSON.
 * - Errors are classified so the ingestion workflow can decide retry vs
 *   needs_review vs failed.
 */

export type FirecrawlErrorCode =
  | "rate_limited"
  | "blocked"
  | "not_found"
  | "timeout"
  | "parse_error"
  | "not_configured"
  | "unknown";

export class FirecrawlError extends Error {
  readonly code: FirecrawlErrorCode;
  readonly status?: number;
  constructor(code: FirecrawlErrorCode, message: string, status?: number) {
    super(message);
    this.name = "FirecrawlError";
    this.code = code;
    this.status = status;
  }
}

let client: Firecrawl | null = null;

export function getFirecrawlClient(): Firecrawl {
  const apiKey = process.env.FIRECRAWL_API_KEY;
  if (!apiKey) {
    throw new FirecrawlError("not_configured", "FIRECRAWL_API_KEY is not set.");
  }
  if (!client) {
    client = new Firecrawl({ apiKey });
  }
  return client;
}

export function isFirecrawlConfigured(): boolean {
  return Boolean(process.env.FIRECRAWL_API_KEY);
}

function classifyError(error: unknown): FirecrawlError {
  if (error instanceof FirecrawlError) return error;
  const maybe = error as {
    status?: number;
    statusCode?: number;
    code?: string;
    message?: string;
  } | null;
  const status = maybe?.status ?? maybe?.statusCode;
  const message = maybe?.message ?? "Firecrawl request failed.";

  if (status === 429 || /rate limit|too many requests|429/i.test(message)) {
    return new FirecrawlError("rate_limited", message, status);
  }
  if (status === 402 || /quota|credits|insufficient/i.test(message)) {
    return new FirecrawlError("rate_limited", message, status);
  }
  if (status === 403 || /blocked|forbidden|cloudflare|captcha/i.test(message)) {
    return new FirecrawlError("blocked", message, status);
  }
  if (status === 404 || /not found|404/i.test(message)) {
    return new FirecrawlError("not_found", message, status);
  }
  if (
    /timeout|timed out|ETIMEDOUT|AbortError|aborted/i.test(message) ||
    maybe?.code === "ETIMEDOUT"
  ) {
    return new FirecrawlError("timeout", message, status);
  }
  if (/parse|invalid|unexpected token/i.test(message)) {
    return new FirecrawlError("parse_error", message, status);
  }
  return new FirecrawlError("unknown", message, status);
}

// ---------------------------------------------------------------------------
// Normalized result schemas
// ---------------------------------------------------------------------------

export const scrapedPageSchema = z.object({
  url: z.string().url(),
  markdown: z.string(),
  title: z.string().optional(),
  description: z.string().optional(),
  statusCode: z.number().int().optional(),
  contentHash: z.string(),
});
export type ScrapedPage = z.infer<typeof scrapedPageSchema>;

const searchResultSchema = z.object({
  url: z.string().url(),
  title: z.string().default("Untitled"),
  description: z.string().default(""),
});
export const searchResultsSchema = z.object({
  query: z.string(),
  results: z.array(searchResultSchema),
});
export type SearchResults = z.infer<typeof searchResultsSchema>;

function pickString(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (typeof value === "string" && value.trim().length > 0) return value;
  }
  return undefined;
}

function normalizeScrape(raw: unknown, requestedUrl: string): ScrapedPage {
  const doc = (raw ?? {}) as Record<string, unknown>;
  const metadata = (doc.metadata ?? {}) as Record<string, unknown>;
  const markdown = pickString(doc.markdown, doc.content, doc.html) ?? "";
  const url =
    pickString(metadata.sourceURL, metadata.url, doc.url) ?? requestedUrl;
  const title = pickString(metadata.title, doc.title);
  const description = pickString(metadata.description, doc.description);
  const statusCode =
    typeof metadata.statusCode === "number"
      ? metadata.statusCode
      : typeof doc.statusCode === "number"
        ? doc.statusCode
        : undefined;

  const parsed = scrapedPageSchema.safeParse({
    url,
    markdown,
    title,
    description,
    statusCode,
    contentHash: hashContent(markdown),
  });
  if (!parsed.success) {
    throw new FirecrawlError(
      "parse_error",
      `Scrape response missing required fields: ${parsed.error.issues[0]?.message}`,
    );
  }
  return parsed.data;
}

/** Scrape a single public page into normalized markdown. */
export async function scrapeUrl(url: string): Promise<ScrapedPage> {
  try {
    const fc = getFirecrawlClient();
    const result = await fc.scrape(url, {
      formats: ["markdown"],
      onlyMainContent: true,
      timeout: 30_000,
    });
    return normalizeScrape(result as unknown, url);
  } catch (error) {
    throw classifyError(error);
  }
}

type RawSearchItem = Record<string, unknown>;

function normalizeSearch(raw: unknown, query: string): SearchResults {
  const root = (raw ?? {}) as Record<string, unknown>;
  const candidates: unknown[] = Array.isArray(root.web)
    ? root.web
    : Array.isArray(root.data)
      ? root.data
      : Array.isArray(root.results)
        ? root.results
        : [];

  const results = candidates
    .map((item): RawSearchItem => (item ?? {}) as RawSearchItem)
    .map((item) => ({
      url: pickString(item.url, item.link),
      title: pickString(item.title, item.name) ?? "Untitled",
      description:
        pickString(item.description, item.snippet, item.content) ?? "",
    }))
    .filter(
      (item): item is { url: string; title: string; description: string } =>
        Boolean(item.url),
    );

  return searchResultsSchema.parse({ query, results });
}

/** Curated web search for opportunity discovery. */
export async function searchWeb(
  query: string,
  options: { limit?: number } = {},
): Promise<SearchResults> {
  try {
    const fc = getFirecrawlClient();
    const result = await fc.search(query, {
      limit: options.limit ?? 10,
    });
    return normalizeSearch(result as unknown, query);
  } catch (error) {
    throw classifyError(error);
  }
}

/**
 * Parse a document. Firecrawl's Parse endpoint accepts uploaded file
 * payloads; for document URLs we scrape (Firecrawl extracts PDF markdown).
 */
export async function parseDocument(source: string): Promise<ScrapedPage> {
  if (/^https?:\/\//.test(source)) {
    return scrapeUrl(source);
  }
  try {
    const fc = getFirecrawlClient();
    const result = await fc.parse({ data: source, filename: "document.pdf" });
    return normalizeScrape(result as unknown, "document://upload");
  } catch (error) {
    throw classifyError(error);
  }
}

/** Batch scrape several URLs; individual failures are returned per item. */
export async function batchScrape(
  urls: string[],
): Promise<Array<{ url: string; page?: ScrapedPage; error?: string }>> {
  const unique = [...new Set(urls)].slice(0, 25);
  const settled = await Promise.allSettled(unique.map((url) => scrapeUrl(url)));
  return settled.map((outcome, index) => {
    if (outcome.status === "fulfilled") {
      return { url: unique[index], page: outcome.value };
    }
    const error = classifyError(outcome.reason);
    return { url: unique[index], error: error.message };
  });
}

// ---------------------------------------------------------------------------
// Deep research (Firecrawl Agent API) — gated by RESEARCH_AGENT_ENABLED.
// ---------------------------------------------------------------------------

export const deepResearchLeadSchema = z.object({
  title: z.string().trim().min(1).max(200),
  organization: z.string().trim().max(200).optional(),
  url: z.string().url(),
  summary: z.string().trim().max(500).optional(),
  deadline: z.string().trim().max(120).optional(),
  location: z.string().trim().max(120).optional(),
  funding: z.string().trim().max(200).optional(),
});
export type DeepResearchLead = z.infer<typeof deepResearchLeadSchema>;

export const deepResearchResultSchema = z.object({
  query: z.string(),
  leads: z.array(deepResearchLeadSchema).max(12),
  notes: z.string().max(1000).optional(),
});
export type DeepResearchResult = z.infer<typeof deepResearchResultSchema>;

function normalizeAgentLeads(raw: unknown): DeepResearchLead[] {
  const root = isRecord(raw) ? raw : {};
  const candidates = Array.isArray(root.leads)
    ? root.leads
    : Array.isArray(root.opportunities)
      ? root.opportunities
      : Array.isArray(root.results)
        ? root.results
        : Array.isArray(raw)
          ? raw
          : [];

  const leads: DeepResearchLead[] = [];
  for (const item of candidates) {
    if (!isRecord(item)) continue;
    const url = pickString(item.url, item.link, item.applicationUrl);
    if (!url) continue;
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(url);
    } catch {
      continue;
    }
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      continue;
    }
    const parsed = deepResearchLeadSchema.safeParse({
      title: pickString(item.title, item.name) ?? parsedUrl.hostname,
      organization: pickString(item.organization, item.org, item.provider),
      url: parsedUrl.toString(),
      summary: pickString(item.summary, item.description, item.snippet),
      deadline: pickString(item.deadline, item.deadlineDate, item.closesAt),
      location: pickString(item.location, item.country, item.eligibility),
      funding: pickString(item.funding, item.fundingType, item.amount),
    });
    if (parsed.success) leads.push(parsed.data);
    if (leads.length >= 12) break;
  }
  return leads;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Run Firecrawl Agent for an open-ended opportunity research request.
 * Returns normalized, untrusted leads (URLs + snippets) — callers must treat
 * them as external leads, not verified catalogue facts.
 */
export async function runDeepResearchAgent(
  query: string,
  options: { maxCredits?: number; timeoutSeconds?: number } = {},
): Promise<DeepResearchResult> {
  if (process.env.RESEARCH_AGENT_ENABLED !== "true") {
    throw new FirecrawlError(
      "not_configured",
      "Deep research is disabled (RESEARCH_AGENT_ENABLED is not true).",
    );
  }
  try {
    const fc = getFirecrawlClient();
    const response = await fc.agent({
      prompt:
        "Find real, currently relevant opportunities matching this request. " +
        "Return only opportunities with a direct application or official information URL. " +
        "Prefer official/primary sources. Do not invent deadlines or eligibility. " +
        `Request: ${query}`,
      schema: {
        type: "object",
        properties: {
          leads: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string" },
                organization: { type: "string" },
                url: { type: "string" },
                summary: { type: "string" },
                deadline: { type: "string" },
                location: { type: "string" },
                funding: { type: "string" },
              },
              required: ["title", "url"],
            },
          },
          notes: { type: "string" },
        },
        required: ["leads"],
      },
      model: "spark-2",
      maxCredits: options.maxCredits ?? 25,
      timeout: options.timeoutSeconds ?? 120,
      pollInterval: 2,
    });

    const payload = (response ?? {}) as unknown as Record<string, unknown>;
    const data = payload.data ?? payload;
    const leads = normalizeAgentLeads(data);
    const notes = isRecord(data)
      ? pickString(data.notes, data.summary)
      : undefined;
    return deepResearchResultSchema.parse({
      query,
      leads,
      ...(notes ? { notes: sanitizeText(notes, 1000) } : {}),
    });
  } catch (error) {
    throw classifyError(error);
  }
}

function sanitizeText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}
