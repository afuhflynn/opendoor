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
