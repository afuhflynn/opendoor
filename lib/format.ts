/**
 * Small, dependency-free formatting helpers shared across the app.
 * All timestamps are epoch milliseconds (Convex convention).
 */

export function formatDate(
  value?: number | null,
  options?: Intl.DateTimeFormatOptions,
): string {
  if (!value) return "—";
  return new Date(value).toLocaleDateString(
    undefined,
    options ?? { year: "numeric", month: "short", day: "numeric" },
  );
}

export function formatDateShort(value?: number | null): string {
  if (!value) return "Date not stated";
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateLong(value?: number | null): string {
  if (!value) return "Date not stated";
  return new Date(value).toLocaleDateString(undefined, {
    weekday: "short",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(value?: number | null): string {
  if (!value) return "—";
  return new Date(value).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "just now", "5m ago", "2h ago", "3d ago", then a date. */
export function relativeTime(
  value?: number | null,
  now: number = Date.now(),
): string {
  if (!value) return "";
  const diff = value - now;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" });

  if (abs < MINUTE) return rtf.format(Math.round(diff / 1000), "second");
  if (abs < HOUR) return rtf.format(Math.round(diff / MINUTE), "minute");
  if (abs < DAY) return rtf.format(Math.round(diff / HOUR), "hour");
  if (abs < 7 * DAY) return rtf.format(Math.round(diff / DAY), "day");
  return formatDateShort(value);
}

export function daysFromNow(value?: number | null, now = Date.now()): number {
  if (!value) return Number.POSITIVE_INFINITY;
  return Math.ceil((value - now) / DAY);
}

export function initials(name?: string | null, email?: string | null): string {
  const source = name?.trim() || email?.split("@")[0]?.trim() || "?";
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase().slice(0, 2);
  }
  return source.slice(0, 2).toUpperCase();
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function pluralize(count: number, singular: string, plural?: string) {
  return count === 1 ? singular : (plural ?? `${singular}s`);
}
