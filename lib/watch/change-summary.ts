export type ChangeField = {
  field: string;
  previous?: string;
  current?: string;
  summary: string;
};

const FIELD_LABELS: Record<string, string> = {
  deadline: "Deadline",
  deadlineAt: "Deadline",
  title: "Title",
  description: "Description",
  funding: "Funding",
  fundingType: "Funding type",
  fundingDetails: "Funding details",
  benefits: "Benefits",
  eligibility: "Eligibility",
  requiredDocuments: "Required documents",
  applicationUrl: "Application link",
  instructions: "Application instructions",
  source_content: "Source page content",
};

export function humanizeFieldName(field: string): string {
  return (
    FIELD_LABELS[field] ??
    field
      .replace(/[_-]+/g, " ")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/^./, (c) => c.toUpperCase())
  );
}

export function summarizeChangedFields(
  changedFields: ChangeField[] | undefined,
  fallback = "Source content changed on refresh.",
): string {
  const fields = (changedFields ?? []).filter((f) => f.field.trim().length > 0);
  if (fields.length === 0) return fallback;

  const labels = [...new Set(fields.map((f) => humanizeFieldName(f.field)))];
  if (labels.length === 1) {
    const only = fields[0];
    return (
      only?.summary?.trim() || `${labels[0]} was updated on the source page.`
    );
  }
  if (labels.length === 2) {
    return `${labels[0]} and ${labels[1]} changed on the source page.`;
  }
  return `${labels[0]}, ${labels[1]}, and ${labels.length - 2} more changed on the source page.`;
}

export function normalizeChangedFields(
  changedFields: ChangeField[] | undefined,
): ChangeField[] {
  return (changedFields ?? [])
    .filter((f) => f.field.trim().length > 0)
    .map((f) => ({
      field: f.field.trim(),
      previous: f.previous?.trim() || undefined,
      current: f.current?.trim() || undefined,
      summary:
        f.summary?.trim() ||
        `${humanizeFieldName(f.field)} changed on the source page.`,
    }));
}
