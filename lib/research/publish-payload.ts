import type { ExtractedOpportunity } from "@/lib/contracts/ai";

export type PublishDecision = "published" | "needs_review";

/**
 * Maps a validated extraction to the shape the Convex `ingestion.publish`
 * mutation expects (AI-only fields like ambiguities are dropped; status is
 * attached from the deterministic decision).
 */
export function toOpportunityArgs(
  opp: ExtractedOpportunity,
  decision: PublishDecision,
) {
  return {
    slug: opp.slug,
    title: opp.title,
    organization: opp.organization,
    category: opp.category,
    summary: opp.summary,
    description: opp.description,
    locationScope: opp.locationScope,
    countries: opp.countries,
    workModes: opp.workModes,
    fundingType: opp.fundingType,
    fundingDetails: opp.fundingDetails,
    benefits: opp.benefits,
    requiredDocuments: opp.requiredDocuments,
    educationLevels: opp.educationLevels,
    fieldsOfStudy: opp.fieldsOfStudy,
    ageMin: opp.ageMin,
    ageMax: opp.ageMax,
    experienceYearsMin: opp.experienceYearsMin,
    graduationYearMin: opp.graduationYearMin,
    graduationYearMax: opp.graduationYearMax,
    nationalityRules: opp.nationalityRules,
    restrictions: opp.restrictions,
    deadlineType: opp.deadlineType,
    deadlineAt: opp.deadlineAt,
    applicationUrl: opp.applicationUrl,
    instructions: opp.instructions,
    status: decision,
    isDemo: false,
    verificationStatus:
      decision === "published"
        ? ("verified" as const)
        : ("needs_review" as const),
  };
}

export function publisherDomainOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}
