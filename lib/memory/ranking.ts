const STOP = new Set([
  "opportunity",
  "opportunities",
  "preferences",
  "preferred",
  "skills",
  "interests",
  "career",
  "goals",
  "field",
  "study",
  "user",
  "their",
  "with",
  "that",
  "this",
  "from",
  "have",
  "wants",
  "looking",
  "about",
  "funding",
  "locations",
  "categories",
  "work",
  "modes",
  "entrepreneurship",
  "find",
  "and",
  "the",
  "for",
  "are",
  "into",
]);

function terms(text: string) {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/_/g, " ")
      .match(/[a-z0-9]{3,}/g) ?? []
  ).filter((term) => !STOP.has(term));
}

/** Memory affects relevance only; deterministic eligibility is unchanged. */
export function applyMemoryToRelevance(
  score: number,
  reasons: string[],
  opportunity: {
    title?: string;
    summary?: string;
    category?: string;
    fieldsOfStudy?: string[];
    countries?: string[];
    fundingType?: string;
    workModes?: string[];
  },
  context: string[],
) {
  if (context.length === 0) return { score, reasons };
  const available = new Set(
    terms(
      [
        opportunity.title,
        opportunity.summary,
        opportunity.category,
        ...(opportunity.fieldsOfStudy ?? []),
        ...(opportunity.countries ?? []),
        opportunity.fundingType,
        ...(opportunity.workModes ?? []),
      ]
        .filter(Boolean)
        .join(" "),
    ),
  );
  const matched = Array.from(new Set(context.flatMap(terms))).filter((term) =>
    available.has(term),
  );
  if (matched.length === 0) return { score, reasons };
  return {
    score: Math.min(100, score + Math.min(10, matched.length * 2)),
    reasons: [
      ...reasons,
      `Matches your saved interests: ${matched.slice(0, 3).join(", ")}`,
    ],
  };
}
