import { z } from "zod";
import {
  deadlineTypeSchema,
  fundingTypeSchema,
  locationScopeSchema,
  nationalityRulesSchema,
  opportunityCategorySchema,
  opportunityRestrictionSchema,
} from "./opportunity";

export const evidenceSchema = z.object({
  field: z.string().min(1),
  value: z.string().min(1),
  quote: z.string().min(1),
  sourceUrl: z.string().url(),
});

export type Evidence = z.infer<typeof evidenceSchema>;

export const ambiguitySchema = z.object({
  field: z.string().min(1),
  note: z.string().min(1),
});

export const extractedOpportunitySchema = z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().min(2).max(200),
  organization: z.string().min(2).max(160),
  category: opportunityCategorySchema,
  summary: z.string().min(10).max(500),
  description: z.string().min(20).max(8000),
  locationScope: locationScopeSchema,
  countries: z.array(z.string()).default([]),
  workModes: z.array(z.string()).default([]),
  fundingType: fundingTypeSchema,
  fundingDetails: z.string().default(""),
  benefits: z.array(z.string()).default([]),
  requiredDocuments: z.array(z.string()).default([]),
  educationLevels: z.array(z.string()).default([]),
  fieldsOfStudy: z.array(z.string()).default([]),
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
  instructions: z.string().default(""),
  evidence: z.array(evidenceSchema).default([]),
  ambiguities: z.array(ambiguitySchema).default([]),
});

export type ExtractedOpportunity = z.infer<typeof extractedOpportunitySchema>;

export const extractionOutputSchema = z.object({
  opportunity: extractedOpportunitySchema,
  evidence: z.array(evidenceSchema),
  ambiguities: z.array(ambiguitySchema),
});

export type ExtractionOutput = z.infer<typeof extractionOutputSchema>;
