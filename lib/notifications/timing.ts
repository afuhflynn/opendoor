export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;

export type TimingPreferences = {
  quietHoursStart?: string;
  quietHoursEnd?: string;
  timezone: string;
};

export function isValidTime(value: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isValidTimezone(value: string) {
  if (!value || value.length > 80) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format(0);
    return true;
  } catch {
    return false;
  }
}

export function localParts(now: number, timezone: string) {
  const zone = isValidTimezone(timezone) ? timezone : "UTC";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(now));
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  const year = get("year");
  const month = get("month");
  const day = get("day");
  return {
    dayNumber: Date.UTC(year, month - 1, day) / DAY,
    minutes: (get("hour") % 24) * 60 + get("minute"),
  };
}

function toMinutes(value: string) {
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

export function isQuietTime(now: number, prefs: TimingPreferences) {
  const { quietHoursStart: start, quietHoursEnd: end } = prefs;
  if (!start || !end || !isValidTime(start) || !isValidTime(end)) return false;
  const a = toMinutes(start);
  const b = toMinutes(end);
  if (a === b) return false;
  const { minutes } = localParts(now, prefs.timezone);
  return a < b ? minutes >= a && minutes < b : minutes >= a || minutes < b;
}

/** Returns the first moment outside quiet hours, accounting for DST changes. */
export function nextAllowedTime(now: number, prefs: TimingPreferences): number {
  if (!isQuietTime(now, prefs)) return now;
  let cursor = Math.floor(now / 60_000) * 60_000 + 60_000;
  // Scan in five-minute increments, then refine to the exact minute.
  for (let i = 0; i < 12 * 28; i++) {
    const next = cursor + 5 * 60_000;
    if (!isQuietTime(next, prefs)) {
      for (let t = cursor; t <= next; t += 60_000) {
        if (!isQuietTime(t, prefs)) return t;
      }
      return next;
    }
    cursor = next;
  }
  return cursor;
}

export type DeadlineReminder = {
  leadDay: number;
  calendarDays: number;
};

/**
 * Date-only deadlines are stored as UTC midnight. Other deadlines keep their
 * exact time. Reminders start at 08:00 local time on the selected lead day.
 */
export function effectiveDeadline(deadlineAt: number, timezone: string) {
  if (deadlineAt % DAY !== 0) return deadlineAt;
  // Find the end of that calendar date in the user's timezone.
  const targetDay = Math.floor(deadlineAt / DAY);
  let candidate = deadlineAt + DAY;
  for (let i = 0; i < 4; i++) {
    const local = localParts(candidate, timezone);
    const diff = (local.dayNumber - (targetDay + 1)) * 1440 + local.minutes;
    if (diff === 0) break;
    candidate -= diff * 60_000;
  }
  return candidate - 1;
}

export function dueDeadlineReminder(
  deadlineAt: number,
  leadDays: number[],
  now: number,
  prefs: TimingPreferences,
): DeadlineReminder | null {
  if (leadDays.length === 0) return null;
  if (now >= effectiveDeadline(deadlineAt, prefs.timezone)) return null;
  const local = localParts(now, prefs.timezone);
  if (local.minutes < 8 * 60 || isQuietTime(now, prefs)) return null;
  const deadlineDay =
    deadlineAt % DAY === 0
      ? Math.floor(deadlineAt / DAY)
      : localParts(deadlineAt, prefs.timezone).dayNumber;
  const calendarDays = deadlineDay - local.dayNumber;
  // Pick the closest lead day already reached. This catches missed cron runs
  // without sending several stale reminders at once.
  const reached = leadDays
    .filter((day) => day >= calendarDays)
    .sort((a, b) => a - b);
  if (reached.length === 0) return null;
  return { leadDay: reached[0], calendarDays: Math.max(0, calendarDays) };
}

export function safeInternalHref(
  href: string | undefined,
  fallback = "/dashboard",
) {
  if (!href) return fallback;
  if (!href.startsWith("/") || href.startsWith("//") || href.includes("\\")) {
    return fallback;
  }
  for (let i = 0; i < href.length; i++) {
    if (href.charCodeAt(i) < 32) return fallback;
  }
  return href;
}

export function externalHref(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}
