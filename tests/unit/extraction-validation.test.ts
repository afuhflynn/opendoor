import { describe, expect, it } from "vitest";
import { rawExtractionSchema } from "@/lib/ai/extract-schema";
import {
  findMissingCriticalEvidence,
  validateExtraction,
} from "@/lib/research/validate";

const SOURCE_URL = "https://example.org/fellowship";

function completeRaw(overrides: Record<string, unknown> = {}) {
  return rawExtractionSchema.parse({
    title: "Mastercard Foundation Scholars Program 2027",
    organization: "Mastercard Foundation",
    category: "fellowship",
    summary:
      "A fully funded fellowship for African undergraduate and graduate students.",
    description:
      "The program provides full scholarships, mentorship, and leadership development for scholars from across Africa studying at partner universities.",
    eligibleCountries: { scope: "list", countries: ["Cameroon", "Ghana"] },
    workModes: ["onsite"],
    fundingType: "fully funded",
    benefits: ["Full tuition", "Stipend", "Travel"],
    requiredDocuments: ["Transcript", "Essay"],
    educationLevels: ["undergraduate"],
    fieldsOfStudy: ["Any field"],
    deadline: { kind: "fixed", date: "2027-01-15" },
    applicationUrl: "https://apply.example.org/mastercard",
    instructions: "Apply through the university portal.",
    evidence: [
      {
        field: "deadline",
        value: "2027-01-15",
        quote: "Applications close on January 15, 2027 at 23:59 WAT.",
        sourceUrl: SOURCE_URL,
      },
      {
        field: "nationality",
        value: "Cameroon, Ghana",
        quote: "Open to citizens of Cameroon and Ghana.",
        sourceUrl: SOURCE_URL,
      },
      {
        field: "education",
        value: "undergraduate",
        quote:
          "Applicants must be enrolled in an undergraduate degree program.",
        sourceUrl: SOURCE_URL,
      },
      {
        field: "funding",
        value: "fully funded",
        quote: "The scholarship covers tuition, accommodation, and a stipend.",
        sourceUrl: SOURCE_URL,
      },
    ],
    ambiguities: [],
    ...overrides,
  });
}

describe("findMissingCriticalEvidence", () => {
  it("flags missing deadline and eligibility evidence", () => {
    const missing = findMissingCriticalEvidence([
      { field: "title", quote: "Some title" },
    ]);
    expect(missing).toContain("deadline");
    expect(missing).toContain("eligibility");
  });

  it("passes when both groups are covered", () => {
    const missing = findMissingCriticalEvidence([
      { field: "deadline", quote: "Closes 15 January 2027" },
      { field: "nationality", quote: "Open to Cameroonian citizens" },
    ]);
    expect(missing).toEqual([]);
  });
});

describe("validateExtraction", () => {
  it("publishes a complete, evidence-backed extraction", () => {
    const outcome = validateExtraction(completeRaw(), SOURCE_URL);
    expect(outcome.opportunity).not.toBeNull();
    expect(outcome.decision).toBe("published");
    expect(outcome.missingEvidence).toEqual([]);
    expect(outcome.opportunity?.category).toBe("fellowship");
    expect(outcome.opportunity?.fundingType).toBe("fully_funded");
    expect(outcome.opportunity?.locationScope).toBe("africa");
    expect(outcome.opportunity?.deadlineType).toBe("fixed");
    expect(outcome.opportunity?.deadlineAt).toBeTypeOf("number");
    expect(outcome.opportunity?.nationalityRules.scope).toBe("list");
  });

  it("maps scope=all to worldwide", () => {
    const raw = completeRaw({
      eligibleCountries: { scope: "all", countries: [] },
    });
    const outcome = validateExtraction(raw, SOURCE_URL);
    expect(outcome.opportunity?.locationScope).toBe("worldwide");
    expect(outcome.opportunity?.nationalityRules.scope).toBe("all");
  });

  it("parks extractions without critical evidence in needs_review", () => {
    const raw = completeRaw({ evidence: [] });
    const outcome = validateExtraction(raw, SOURCE_URL);
    expect(outcome.decision).toBe("needs_review");
    expect(outcome.reasons.join(" ")).toMatch(/evidence/i);
  });

  it("marks an unparseable fixed deadline as unknown with a reason", () => {
    const raw = completeRaw({
      deadline: { kind: "fixed", date: "sometime next year" },
    });
    const outcome = validateExtraction(raw, SOURCE_URL);
    expect(outcome.opportunity?.deadlineType).toBe("unknown");
    expect(outcome.reasons.join(" ")).toMatch(/deadline/i);
  });

  it("falls back to the source URL when applicationUrl is invalid", () => {
    const raw = completeRaw({ applicationUrl: "not-a-url" });
    const outcome = validateExtraction(raw, SOURCE_URL);
    expect(outcome.opportunity?.applicationUrl).toBe(SOURCE_URL);
  });
});
