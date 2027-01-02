/**
 * Deterministic thread titles derived from the first user prompt.
 * Mirrors the derivation in `convex/research.ts` so the client-side preview,
 * route-time persistence and Convex sync agree on the same title.
 */

export const DEFAULT_THREAD_TITLE = "New research";
export const MAX_THREAD_TITLE_LENGTH = 60;

function stripControlCharacters(value: string): string {
  return Array.from(value)
    .map((char) => {
      const code = char.charCodeAt(0);
      return code < 32 || code === 127 ? " " : char;
    })
    .join("");
}

/**
 * Derive a short, readable thread title from free-form prompt text.
 * Strips markdown markers, collapses whitespace, caps at 60 chars with a
 * single-character ellipsis and falls back to "New research".
 */
export function buildThreadTitle(text: string | undefined | null): string {
  const cleaned = stripControlCharacters(text ?? "")
    .replace(/[`*_>#]+/g, " ")
    .replace(/[[\]()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return DEFAULT_THREAD_TITLE;
  const short =
    cleaned.length > MAX_THREAD_TITLE_LENGTH
      ? `${cleaned.slice(0, MAX_THREAD_TITLE_LENGTH - 3).trimEnd()}…`
      : cleaned;
  return short || DEFAULT_THREAD_TITLE;
}
