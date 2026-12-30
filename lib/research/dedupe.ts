/**
 * Deterministic dedupe for ingested opportunities (BUILD_PLAN §5.4, §10.2).
 *
 * Two layers:
 *  1. canonical URL identity (tracking params stripped, host normalized)
 *  2. fuzzy title/organization/deadline match for pages with different URLs
 *     (e.g. the same fellowship reposted on a portal).
 */

const TRACKING_PARAM_PREFIXES = ["utm_", "mtm_", "pk_"];
const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "gbraid",
  "wbraid",
  "mc_cid",
  "mc_eid",
  "ref",
  "ref_src",
  "source",
  "spm",
  "igshid",
  "twclid",
  "yclid",
]);

export function canonicalizeUrl(raw: string): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return raw.trim();
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const params = new URLSearchParams(url.searchParams);
  for (const key of [...params.keys()]) {
    const lower = key.toLowerCase();
    if (
      TRACKING_PARAMS.has(lower) ||
      TRACKING_PARAM_PREFIXES.some((prefix) => lower.startsWith(prefix))
    ) {
      params.delete(key);
    }
  }
  const query = params.toString();
  let pathname = url.pathname.replace(/\/+$/, "");
  if (pathname === "") pathname = "/";
  return `${url.protocol}//${host}${pathname}${query ? `?${query}` : ""}`;
}

/** Lowercase, strip punctuation/accents-ish noise, collapse whitespace. */
export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeOrganization(org: string): string {
  return normalizeTitle(org)
    .replace(
      /\b(inc|llc|ltd|limited|gmbh|org|organization|foundation|association)\b/g,
      "",
    )
    .replace(/\s+/g, " ")
    .trim();
}

function titleTokens(title: string): Set<string> {
  const stop = new Set([
    "the",
    "a",
    "an",
    "of",
    "for",
    "and",
    "to",
    "in",
    "on",
    "with",
    "by",
    "at",
  ]);
  return new Set(
    normalizeTitle(title)
      .split(" ")
      .filter((token) => token.length > 1 && !stop.has(token)),
  );
}

/** Jaccard similarity over meaningful title tokens, 0..1. */
export function titleSimilarity(a: string, b: string): number {
  const setA = titleTokens(a);
  const setB = titleTokens(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export type DedupeCandidate = {
  title: string;
  organization: string;
  deadlineAt?: number;
  canonicalUrl?: string;
};

export type ExistingOpportunity = DedupeCandidate & {
  _id?: string;
  id?: string;
};

const TITLE_MATCH_THRESHOLD = 0.82;

/**
 * Returns the index of an existing opportunity that is the same as the
 * candidate, or null. URL match wins; otherwise title+org(+deadline) fuzzy.
 */
export function findDuplicateIndex(
  candidate: DedupeCandidate,
  existing: ExistingOpportunity[],
): number | null {
  const candidateCanonical = candidate.canonicalUrl
    ? canonicalizeUrl(candidate.canonicalUrl)
    : undefined;

  for (let i = 0; i < existing.length; i += 1) {
    const item = existing[i];
    if (
      candidateCanonical &&
      item.canonicalUrl &&
      canonicalizeUrl(item.canonicalUrl) === candidateCanonical
    ) {
      return i;
    }
  }

  const candidateOrg = normalizeOrganization(candidate.organization);
  for (let i = 0; i < existing.length; i += 1) {
    const item = existing[i];
    const similarity = titleSimilarity(candidate.title, item.title);
    // Below this the titles are plainly different programmes.
    if (similarity < 0.55) continue;

    const sameOrg =
      candidateOrg.length > 0 &&
      normalizeOrganization(item.organization) === candidateOrg;
    const sameDeadline =
      candidate.deadlineAt !== undefined &&
      item.deadlineAt !== undefined &&
      Math.abs(candidate.deadlineAt - item.deadlineAt) <
        7 * 24 * 60 * 60 * 1000;

    // Near-identical titles need no other signal; otherwise require org or
    // deadline agreement to avoid merging distinct programmes.
    const strongTitle = similarity >= 0.95;
    const titleMatch = similarity >= TITLE_MATCH_THRESHOLD;
    const orgMatch = sameOrg && similarity >= 0.6;
    const deadlineMatch = sameDeadline && similarity >= 0.6;
    if (strongTitle || titleMatch || orgMatch || deadlineMatch) {
      return i;
    }
  }

  return null;
}
