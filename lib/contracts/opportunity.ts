import { z } from "zod";

export const opportunityCategorySchema = z.enum([
  "scholarship",
  "fellowship",
  "grant",
  "internship",
  "hackathon",
  "accelerator",
  "competition",
  "conference",
  "job",
  "other",
]);

export type OpportunityCategory = z.infer<typeof opportunityCategorySchema>;

export const locationScopeSchema = z.enum([
  "cameroon",
  "africa",
  "worldwide",
  "other",
]);

export type LocationScope = z.infer<typeof locationScopeSchema>;

export const fundingTypeSchema = z.enum([
  "fully_funded",
  "partially_funded",
  "paid",
  "unpaid",
  "unknown",
]);

export type FundingType = z.infer<typeof fundingTypeSchema>;

export const deadlineTypeSchema = z.enum([
  "fixed",
  "rolling",
  "open",
  "unknown",
]);

export type DeadlineType = z.infer<typeof deadlineTypeSchema>;

export const opportunityStatusSchema = z.enum([
  "published",
  "needs_review",
  "closed",
  "archived",
]);

export type OpportunityStatus = z.infer<typeof opportunityStatusSchema>;

export const verificationStatusSchema = z.enum([
  "verified",
  "needs_review",
  "unverified",
]);

export type VerificationStatus = z.infer<typeof verificationStatusSchema>;

export const nationalityRulesSchema = z.object({
  scope: z.enum(["all", "list", "unknown"]),
  countries: z.array(z.string().trim().min(1)).default([]),
});

export type NationalityRules = z.infer<typeof nationalityRulesSchema>;

export const opportunityRestrictionSchema = z.object({
  criterion: z.string().trim().min(1),
  requirement: z.string().trim().min(1),
  acceptedValues: z.array(z.string().trim().min(1)).optional(),
});

export type OpportunityRestriction = z.infer<
  typeof opportunityRestrictionSchema
>;

export const opportunityFieldsSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(120)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug must be lowercase kebab-case"),
  title: z.string().trim().min(2).max(200),
  organization: z.string().trim().min(2).max(160),
  category: opportunityCategorySchema,
  summary: z.string().trim().min(10).max(500),
  description: z.string().trim().min(20).max(8000),
  locationScope: locationScopeSchema,
  countries: z.array(z.string().trim().min(1)).default([]),
  workModes: z.array(z.string().trim().min(1)).default([]),
  fundingType: fundingTypeSchema,
  fundingDetails: z.string().trim().max(2000).default(""),
  benefits: z.array(z.string().trim().min(1)).default([]),
  requiredDocuments: z.array(z.string().trim().min(1)).default([]),
  educationLevels: z.array(z.string().trim().min(1)).default([]),
  fieldsOfStudy: z.array(z.string().trim().min(1)).default([]),
  ageMin: z.number().int().min(0).max(100).optional(),
  ageMax: z.number().int().min(0).max(100).optional(),
  experienceYearsMin: z.number().min(0).max(60).optional(),
  graduationYearMin: z.number().int().min(1950).max(2100).optional(),
  graduationYearMax: z.number().int().min(1950).max(2100).optional(),
  nationalityRules: nationalityRulesSchema,
  restrictions: z.array(opportunityRestrictionSchema).optional(),
  deadlineType: deadlineTypeSchema,
  deadlineAt: z.number().int().optional(),
  applicationUrl: z.string().url(),
  instructions: z.string().trim().max(4000).default(""),
  status: opportunityStatusSchema.default("needs_review"),
  verificationStatus: verificationStatusSchema.default("unverified"),
  lastVerifiedAt: z.number().int().optional(),
  isDemo: z.boolean().default(false),
});

export type OpportunityInput = z.infer<typeof opportunityFieldsSchema>;

export const opportunityListQuerySchema = z.object({
  category: opportunityCategorySchema.optional(),
  fundingType: fundingTypeSchema.optional(),
  locationScope: locationScopeSchema.optional(),
  workMode: z.string().trim().min(1).optional(),
  deadlineBefore: z.number().int().optional(),
  limit: z.number().int().min(1).max(100).default(50),
});

export type OpportunityListQuery = z.infer<typeof opportunityListQuerySchema>;

export const opportunitySearchQuerySchema = opportunityListQuerySchema.extend({
  query: z.string().trim().min(1).max(200),
});

export type OpportunitySearchQuery = z.infer<
  typeof opportunitySearchQuerySchema
>;

export function buildOpportunitySearchText(opportunity: {
  title: string;
  organization: string;
  summary: string;
  fieldsOfStudy?: string[];
  countries?: string[];
}) {
  return [
    opportunity.title,
    opportunity.organization,
    opportunity.summary,
    ...(opportunity.fieldsOfStudy ?? []),
    ...(opportunity.countries ?? []),
  ]
    .join(" ")
    .toLowerCase();
}
