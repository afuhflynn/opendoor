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
  type: z.string().min(1).max(120),
  text: z.string().optional(),
  toolCallId: z.string().optional(),
  toolName: z.string().optional(),
  state: z.string().optional(),
  inputJson: z.string().optional(),
  outputJson: z.string().optional(),
  errorText: z.string().optional(),
  approvalJson: z.string().optional(),
});

export type PersistedResearchMessagePart = z.infer<
  typeof researchMessagePartSchema
>;

export const createResearchThreadSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
});

export type CreateResearchThreadInput = z.infer<
  typeof createResearchThreadSchema
>;

export const renameResearchThreadSchema = z.object({
  threadId: z.string().min(1),
  title: z.string().trim().min(1).max(160),
});

export const appendResearchMessageSchema = z.object({
  threadId: z.string().min(1),
  role: researchRoleSchema,
  parts: z.array(researchMessagePartSchema).min(1),
});

/** Persisted message shape read back from Convex for UI hydration. */
export const persistedResearchMessageSchema = z.object({
  _id: z.string(),
  clientId: z.string().optional(),
  role: researchRoleSchema,
  parts: z.array(researchMessagePartSchema),
  createdAt: z.number(),
});

export type PersistedResearchMessage = z.infer<
  typeof persistedResearchMessageSchema
>;

/** Message shape written to Convex (persistUserTurn / syncThreadMessages). */
export const persistedResearchMessageInputSchema = z.object({
  clientId: z.string().min(1).max(128),
  role: researchRoleSchema,
  parts: z.array(researchMessagePartSchema),
});

export type PersistedResearchMessageInput = z.infer<
  typeof persistedResearchMessageInputSchema
>;

/** Thread metadata + transcript returned by `research.getThread`. */
export const researchThreadSchema = z.object({
  _id: z.string(),
  title: z.string(),
  lastMessagePreview: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const researchThreadDetailSchema = z.object({
  thread: researchThreadSchema,
  messages: z.array(persistedResearchMessageSchema),
});

export const researchThreadSummarySchema = z.object({
  _id: z.string(),
  title: z.string(),
  lastMessagePreview: z.string(),
  updatedAt: z.number(),
});

export type ResearchThreadSummary = z.infer<typeof researchThreadSummarySchema>;

export type ResearchThreadDetail = z.infer<typeof researchThreadDetailSchema>;

/** Client → server chat request envelope (messages remain AI SDK UIMessages). */
export const CHAT_MAX_MESSAGES = 100;
export const CHAT_MAX_MESSAGE_CHARS = 8_000;
export const CHAT_MAX_TOTAL_CHARS = 200_000;

export const chatRequestBodySchema = z.object({
  id: z.string().trim().min(1).max(128),
  messages: z.array(z.unknown()).min(1).max(CHAT_MAX_MESSAGES),
});

export type ChatRequestBody = z.infer<typeof chatRequestBodySchema>;

/** Grounded citation returned from stored opportunity sources. */
export const citationSchema = z.object({
  id: z.string().min(1).max(8),
  slug: z.string().min(1),
  title: z.string().min(1),
  organization: z.string().min(1),
  sourceUrl: z.string().min(1),
  sourceLabel: z.string().min(1),
  evidenceQuote: z.string().optional(),
  lastCheckedAt: z.number().optional(),
});

export type Citation = z.infer<typeof citationSchema>;

/**
 * Uniform error contract for `/api/chat` and `/research` UI mapping.
 * - `{ error: message, code }` for auth, Arcjet, validation, missing thread,
 *   AI unavailability, and rate limit responses.
 */
export const chatErrorCodes = {
  notAuthenticated: "NOT_AUTHENTICATED",
  onboardingRequired: "ONBOARDING_REQUIRED",
  invalidInput: "INVALID_INPUT",
  invalidMessages: "INVALID_MESSAGES",
  threadNotFound: "THREAD_NOT_FOUND",
  aiNotConfigured: "AI_NOT_CONFIGURED",
  aiUnavailable: "AI_UNAVAILABLE",
  rateLimited: "RATE_LIMITED",
  promptInjection: "PROMPT_INJECTION_DETECTED",
} as const;

export type ChatErrorCode =
  (typeof chatErrorCodes)[keyof typeof chatErrorCodes];
