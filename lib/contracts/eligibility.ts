import { z } from "zod";

export const eligibilityStatusSchema = z.enum([
  "eligible",
  "potentially_eligible",
  "not_eligible",
]);

export type EligibilityStatus = z.infer<typeof eligibilityStatusSchema>;

export const eligibilityCheckResultSchema = z.enum(["pass", "fail", "unknown"]);

export type EligibilityCheckResult = z.infer<
  typeof eligibilityCheckResultSchema
>;

export const eligibilityCheckSchema = z.object({
  criterion: z.string(),
  requirement: z.string(),
  userValue: z.string().optional(),
  result: eligibilityCheckResultSchema,
  evidenceQuote: z.string().optional(),
  sourceUrl: z.string().optional(),
});

export type EligibilityCheck = z.infer<typeof eligibilityCheckSchema>;

export const eligibilityResultSchema = z.object({
  status: eligibilityStatusSchema,
  checks: z.array(eligibilityCheckSchema),
  missingInfo: z.array(z.string()),
  engineVersion: z.string(),
});

export type EligibilityResult = z.infer<typeof eligibilityResultSchema>;

export const relevanceResultSchema = z.object({
  score: z.number().min(0).max(100),
  reasons: z.array(z.string()),
});

export type RelevanceResult = z.infer<typeof relevanceResultSchema>;

export const assessmentSchema = z.object({
  status: eligibilityStatusSchema,
  checks: z.array(eligibilityCheckSchema),
  missingInfo: z.array(z.string()),
  relevanceScore: z.number().min(0).max(100),
  relevanceReasons: z.array(z.string()),
  engineVersion: z.string(),
  assessedAt: z.number(),
});

export type Assessment = z.infer<typeof assessmentSchema>;
