import { z } from "zod";

export const ingestionJobKindSchema = z.enum([
  "url",
  "search",
  "deep_research",
  "watch_refresh",
]);

export type IngestionJobKind = z.infer<typeof ingestionJobKindSchema>;

export const ingestionJobStatusSchema = z.enum([
  "queued",
  "scraping",
  "extracting",
  "validating",
  "needs_review",
  "published",
  "failed",
]);

export type IngestionJobStatus = z.infer<typeof ingestionJobStatusSchema>;

export const submitOpportunityUrlSchema = z.object({
  url: z
    .string()
    .trim()
    .url("Enter a valid URL")
    .refine((value) => {
      const protocol = new URL(value).protocol;
      return protocol === "http:" || protocol === "https:";
    }, "Only http(s) URLs are supported"),
  kind: ingestionJobKindSchema.default("url"),
});

export type SubmitOpportunityUrlInput = z.infer<
  typeof submitOpportunityUrlSchema
>;

export const researchRoleSchema = z.enum(["user", "assistant", "system"]);

export const researchMessagePartSchema = z.object({
  type: z.string(),
  text: z.string().optional(),
  toolName: z.string().optional(),
  state: z.string().optional(),
  inputJson: z.string().optional(),
  outputJson: z.string().optional(),
});

export const createResearchThreadSchema = z.object({
  title: z.string().trim().min(1).max(160),
});

export const appendResearchMessageSchema = z.object({
  threadId: z.string().min(1),
  role: researchRoleSchema,
  parts: z.array(researchMessagePartSchema).min(1),
});
