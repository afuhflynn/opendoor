/**
 * SSRF guard for user-submitted URLs (BUILD_PLAN §4.3, §10.2).
 *
 * Pure and runtime-agnostic (no Node `dns`/`net` imports) so it can run in
 * Next route handlers, Inngest functions, and unit tests. DNS-rebinding
 * protection at fetch time is handled by the Firecrawl boundary (Firecrawl
 * fetches the URL server-side), so this guard focuses on the URL itself.
 */

export const MAX_URL_LENGTH = 2048;

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
]);

function isIpv4(hostname: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(hostname);
}

function parseIpv4(hostname: string): number[] | null {
  if (!isIpv4(hostname)) return null;
  const parts = hostname.split(".").map((part) => Number(part));
  if (parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return null;
  }
  return parts;
}

function isPrivateIpv4(parts: number[]): boolean {
  const [a, b] = parts;
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 127) return true; // loopback 127.0.0.0/8
  if (a === 0) return true; // "this" network 0.0.0.0/8
  if (a === 169 && b === 254) return true; // link-local + cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmarking
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isBlockedIpv6(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "::1" || host === "::") return true;
  if (host.startsWith("fe80:")) return true; // link-local
  if (host.startsWith("fc") || host.startsWith("fd")) return true; // ULA
  // IPv4-mapped IPv6, e.g. ::ffff:127.0.0.1
  const mapped = host.match(/(?:\d{1,3}\.){3}\d{1,3}$/);
  if (mapped) {
    const parts = parseIpv4(mapped[0]);
    if (parts && isPrivateIpv4(parts)) return true;
  }
  return false;
}

export type UrlSafetyResult =
  | { ok: true; url: URL }
  | { ok: false; reason: string };

/**
 * Validate a candidate URL. Returns a discriminated result so callers can
 * surface a precise reason instead of catching an exception.
 */
export function inspectHttpUrl(raw: unknown): UrlSafetyResult {
  if (typeof raw !== "string" || raw.trim().length === 0) {
    return { ok: false, reason: "Enter a URL." };
  }
  const candidate = raw.trim();
  if (candidate.length > MAX_URL_LENGTH) {
    return {
      ok: false,
      reason: `URL is too long (max ${MAX_URL_LENGTH} characters).`,
    };
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    return { ok: false, reason: "That does not look like a valid URL." };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return {
      ok: false,
      reason: "Only http and https URLs are supported.",
    };
  }

  const hostname = url.hostname.toLowerCase();
  if (BLOCKED_HOSTNAMES.has(hostname)) {
    return {
      ok: false,
      reason: "Local or internal addresses are not allowed.",
    };
  }

  const ipv4 = parseIpv4(hostname);
  if (ipv4 && isPrivateIpv4(ipv4)) {
    return {
      ok: false,
      reason: "Private or internal IP addresses are not allowed.",
    };
  }
  if (hostname.includes(":") && isBlockedIpv6(hostname)) {
    return {
      ok: false,
      reason: "Private or internal IPv6 addresses are not allowed.",
    };
  }

  // Credentials embedded in URLs are suspicious and unnecessary for public
  // opportunity pages.
  if (url.username || url.password) {
    return {
      ok: false,
      reason: "URLs with embedded credentials are not allowed.",
    };
  }

  return { ok: true, url };
}

export function isSafeHttpUrl(raw: unknown): boolean {
  return inspectHttpUrl(raw).ok;
}

/** Throwing variant for boundaries that prefer exceptions (route handlers). */
export function assertSafeHttpUrl(raw: unknown): URL {
  const result = inspectHttpUrl(raw);
  if (!result.ok) {
    throw new SsrfError(result.reason);
  }
  return result.url;
}

export class SsrfError extends Error {
  readonly code = "SSRF_BLOCKED";
  constructor(message: string) {
    super(message);
    this.name = "SsrfError";
  }
}
