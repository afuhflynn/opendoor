/** Conservative extraction of explicit changes when no AI provider is available. */
function lines(markdown: string) {
  return markdown
    .split(/\r?\n/)
    .map((line) => line.replace(/[*_#]/g, "").replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

function parseExplicitDate(value: string): number | undefined {
  const iso = value.match(/\b(\d{4}-\d{2}-\d{2})\b/);
  const candidates = [
    iso?.[1],
    value.match(
      /\b(\d{1,2}\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4})\b/i,
    )?.[1],
    value.match(
      /\b((?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},?\s+\d{4})\b/i,
    )?.[1],
  ].filter((v): v is string => Boolean(v));
  const parsed = new Set<number>();
  for (const candidate of candidates) {
    const normalized = /^\d{4}-/.test(candidate)
      ? `${candidate}T00:00:00Z`
      : /\d{1,2}\s+[A-Za-z]+\s+\d{4}$/.test(candidate)
        ? `${candidate.replace(
            /^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/,
            "$2 $1, $3",
          )} 00:00:00 UTC`
        : `${candidate} 00:00:00 UTC`;
    const time = Date.parse(normalized);
    if (Number.isFinite(time)) parsed.add(time);
  }
  if (parsed.size !== 1) return undefined;
  return Array.from(parsed)[0];
}

const deadlinePattern =
  /\b(deadline|closing date|closes|close on|apply by|applications? (?:close|end)|submission date)\b/i;

export function extractWatchFallback(previous: string, current: string) {
  const before = new Set(lines(previous));
  const nowLines = lines(current);
  const after = new Set(nowLines);
  const added = nowLines.filter((line) => !before.has(line));
  const removed = Array.from(before).filter((line) => !after.has(line));
  const changed = [...added, ...removed];
  const changes: Record<string, unknown> = {};
  const ambiguities: string[] = [];

  const deadlineLines = nowLines.filter((line) => deadlinePattern.test(line));
  const deadlineChanged = changed.some((line) => deadlinePattern.test(line));
  if (deadlineChanged) {
    const dates = new Set(
      deadlineLines
        .map(parseExplicitDate)
        .filter((d): d is number => d !== undefined),
    );
    if (
      dates.size === 1 &&
      deadlineLines.every((line) => parseExplicitDate(line) !== undefined)
    ) {
      changes.deadlineType = "fixed";
      changes.deadlineAt = Array.from(dates)[0];
    } else {
      ambiguities.push(
        "The source changed its deadline information, but the new date is unclear.",
      );
    }
  }

  if (
    added.some((line) =>
      /\b(applications? (?:are |is |have |has )?(?:now )?closed|this (?:call|opportunity|programme|program) (?:is|has) closed|applications? (?:are |is )?no longer (?:being )?accepted)\b/i.test(
        line,
      ),
    )
  ) {
    changes.status = "closed";
  }

  const critical = changed.filter((line) =>
    /\b(eligib\w*|nationalit\w*|citizens?|age limit|funding|funded|scholarship amount|stipend|requirements?)\b/i.test(
      line,
    ),
  );
  if (critical.length > 0) {
    ambiguities.push(
      "Eligibility or funding text changed and needs review because automatic extraction is unavailable.",
    );
  } else if (
    changed.length > 0 &&
    Object.keys(changes).length === 0 &&
    ambiguities.length === 0
  ) {
    // Preserve a visible record without unpublishing the opportunity.
    const shared = added.join(" ").slice(0, 300);
    return {
      changes,
      ambiguities,
      unrecognized: shared || "Source text removed.",
    };
  }
  return { changes, ambiguities, unrecognized: "" };
}
