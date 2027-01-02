/**
 * Intelligently bound free-form text before *processing* (scoring, keyword
 * extraction, AI prompts). This never mutates stored user data — it only keeps
 * downstream work bounded for pathological pastes.
 *
 * Prefers sentence boundaries, then word boundaries, so the slice stays
 * readable. Never throws.
 */
export function smartTruncate(
  value: string | undefined | null,
  max = 6000,
): string {
  if (!value) return "";
  const text = value.trim();
  if (text.length <= max) return text;

  const window = text.slice(0, max);

  const sentenceBreak = Math.max(
    window.lastIndexOf(". "),
    window.lastIndexOf("! "),
    window.lastIndexOf("? "),
    window.lastIndexOf("\n"),
  );
  if (sentenceBreak > max * 0.6) {
    return window.slice(0, sentenceBreak + 1).trim();
  }

  const wordBreak = window.lastIndexOf(" ");
  if (wordBreak > max * 0.8) {
    return window.slice(0, wordBreak).trim();
  }

  return window.trim();
}

/**
 * Replace ASCII control characters with spaces. Used before embedding
 * untrusted/profile/third-party text into prompts and tool outputs so control
 * characters can never smuggle delimiters or terminal sequences.
 */
export function stripControlCharacters(value: string): string {
  let out = "";
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    out += code < 32 || code === 127 ? " " : value[index];
  }
  return out;
}

/**
 * Clamp the short, length-bounded profile fields to their storage limits so an
 * over-long paste can never block completion. Free-form goals are stored whole
 * and only smart-sliced during processing.
 */
export function clampBoundedProfileStrings<T extends Record<string, unknown>>(
  body: T,
): T {
  const limits: Record<string, number> = {
    displayName: 80,
    headline: 120,
    institution: 160,
  };
  const next: Record<string, unknown> = { ...body };
  for (const [key, limit] of Object.entries(limits)) {
    const value = next[key];
    if (typeof value === "string" && value.length > limit) {
      next[key] = smartTruncate(value, limit);
    }
  }
  return next as T;
}
