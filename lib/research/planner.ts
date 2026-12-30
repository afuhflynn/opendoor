/**
 * Research Planner (BUILD_PLAN §10.1).
 *
 * Maps a research request to the cheapest Firecrawl capability that can
 * satisfy it. Pure heuristic — no network, no AI — so it is unit-testable.
 */

export type ResearchCapability =
  | "scrape"
  | "batchScrape"
  | "parse"
  | "search"
  | "agent";

export type ResearchPlan = {
  capability: ResearchCapability;
  /** URLs extracted from the request (for scrape/parse/batchScrape). */
  urls: string[];
  /** The original query, trimmed. */
  query: string;
  reason: string;
};

const URL_PATTERN = /https?:\/\/[^\s,;)]+/gi;
const DOCUMENT_HINT = /\.(pdf|docx?|pptx?)(?:\?|#|$)/i;
const AGENT_HINT =
  /\b(deep research|research agent|find (?:several|multiple|all)|compare (?:opportunities|programs|fellowships))\b/i;

export function extractUrls(text: string): string[] {
  const matches = text.match(URL_PATTERN) ?? [];
  return [...new Set(matches.map((url) => url.replace(/[.,)]+$/, "")))];
}

export function planRequest(request: string): ResearchPlan {
  const query = request.trim();
  const urls = extractUrls(query);

  if (urls.length > 1) {
    return {
      capability: "batchScrape",
      urls,
      query,
      reason: "Multiple URLs supplied; batch scrape is cheapest.",
    };
  }

  if (urls.length === 1) {
    const url = urls[0];
    if (
      DOCUMENT_HINT.test(url) ||
      /\b(pdf|document|guideline)\b/i.test(query)
    ) {
      return {
        capability: "parse",
        urls,
        query,
        reason: "URL points to a document; use Parse.",
      };
    }
    return {
      capability: "scrape",
      urls,
      query,
      reason: "Known URL; scrape the page directly.",
    };
  }

  if (DOCUMENT_HINT.test(query)) {
    return {
      capability: "parse",
      urls: [],
      query,
      reason: "Document request without a URL; Parse capability selected.",
    };
  }

  if (AGENT_HINT.test(query) && process.env.RESEARCH_AGENT_ENABLED === "true") {
    return {
      capability: "agent",
      urls: [],
      query,
      reason: "Open-ended multi-source request; deep research agent enabled.",
    };
  }

  return {
    capability: "search",
    urls: [],
    query,
    reason: "No URL supplied; curated web search discovers candidates.",
  };
}
