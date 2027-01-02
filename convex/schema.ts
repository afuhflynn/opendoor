import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  aiRunOutcome,
  applicationStage,
  applicationTaskType,
  educationLevel,
  eligibilityCheck,
  eligibilityStatus,
  ingestionJobKind,
  ingestionJobStatus,
  notificationMetadata,
  notificationType,
  opportunityFields,
  researchMessagePart,
  researchRole,
  verificationStatus,
  watchCadence,
} from "./validators";

// Better Auth component owns auth tables via convex.config.ts.
// Product tables are added incrementally by phase.

export const educationLevels = educationLevel;

export const profileDraftFields = {
  displayName: v.optional(v.string()),
  headline: v.optional(v.string()),
  countryOfResidence: v.optional(v.string()),
  nationality: v.optional(v.string()),
  dateOfBirth: v.optional(v.string()),
  educationLevel: v.optional(educationLevel),
  fieldOfStudy: v.optional(v.string()),
  graduationYear: v.optional(v.number()),
  institution: v.optional(v.string()),
  skills: v.optional(v.array(v.string())),
  interests: v.optional(v.array(v.string())),
  experienceYears: v.optional(v.number()),
  careerGoals: v.optional(v.string()),
  entrepreneurshipInterests: v.optional(v.array(v.string())),
  preferredCategories: v.optional(v.array(v.string())),
  preferredFunding: v.optional(v.array(v.string())),
  preferredLocations: v.optional(v.array(v.string())),
  preferredWorkModes: v.optional(v.array(v.string())),
  // Full-vision onboarding long-tail (identity/location extras, goals detail,
  // challenges, social links, referral, communication prefs, experiences).
  extras: v.optional(v.any()),
};

const profileFields = {
  displayName: v.string(),
  headline: v.optional(v.string()),
  countryOfResidence: v.string(),
  nationality: v.string(),
  dateOfBirth: v.optional(v.string()),
  educationLevel,
  fieldOfStudy: v.string(),
  graduationYear: v.optional(v.number()),
  institution: v.optional(v.string()),
  skills: v.array(v.string()),
  interests: v.array(v.string()),
  experienceYears: v.optional(v.number()),
  careerGoals: v.string(),
  entrepreneurshipInterests: v.array(v.string()),
  preferredCategories: v.array(v.string()),
  preferredFunding: v.array(v.string()),
  preferredLocations: v.array(v.string()),
  preferredWorkModes: v.array(v.string()),
  // Full-vision onboarding long-tail, validated by Zod at the route boundary.
  extras: v.optional(v.any()),
};

const evidenceItem = v.object({
  field: v.string(),
  value: v.string(),
  quote: v.string(),
  sourceUrl: v.string(),
});

const changedField = v.object({
  field: v.string(),
  previous: v.optional(v.string()),
  current: v.optional(v.string()),
  summary: v.string(),
});

export default defineSchema({
  profiles: defineTable({
    userId: v.string(),
    ...profileFields,
    onboardingCompletedAt: v.optional(v.number()),
    firstMatchDropAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  profileDrafts: defineTable({
    userId: v.string(),
    draft: v.object(profileDraftFields),
    updatedAt: v.number(),
  }).index("by_user", ["userId"]),

  opportunities: defineTable(opportunityFields)
    .index("by_status", ["status"])
    .index("by_category_status", ["category", "status"])
    .index("by_deadline", ["deadlineAt"])
    .index("by_source", ["sourceId"])
    .index("by_slug", ["slug"])
    .searchIndex("search_title", {
      searchField: "searchText",
      filterFields: ["category", "status", "fundingType", "locationScope"],
    }),

  opportunitySources: defineTable({
    opportunityId: v.optional(v.id("opportunities")),
    url: v.string(),
    canonicalUrl: v.string(),
    sourceType: v.union(
      v.literal("official"),
      v.literal("secondary"),
      v.literal("unverified"),
    ),
    publisherDomain: v.string(),
    title: v.string(),
    contentHash: v.string(),
    extractedMarkdown: v.optional(v.string()),
    evidence: v.array(evidenceItem),
    capturedAt: v.number(),
    lastCheckedAt: v.optional(v.number()),
    lastChangedAt: v.optional(v.number()),
    nextCheckAt: v.optional(v.number()),
    checkIntervalHours: v.number(),
    verificationStatus,
    firecrawlMonitorId: v.optional(v.string()),
  })
    .index("by_opportunity", ["opportunityId"])
    .index("by_canonical_url", ["canonicalUrl"])
    .index("by_next_check", ["nextCheckAt"]),

  opportunitySnapshots: defineTable({
    opportunityId: v.id("opportunities"),
    sourceId: v.id("opportunitySources"),
    capturedAt: v.number(),
    contentHash: v.string(),
    changedFields: v.array(changedField),
    changeSummary: v.string(),
    notifiedAt: v.optional(v.number()),
  })
    .index("by_opportunity_captured", ["opportunityId", "capturedAt"])
    .index("by_source_captured", ["sourceId", "capturedAt"]),

  eligibilityAssessments: defineTable({
    userId: v.string(),
    opportunityId: v.id("opportunities"),
    status: eligibilityStatus,
    checks: v.array(eligibilityCheck),
    missingInfo: v.array(v.string()),
    relevanceScore: v.number(),
    relevanceReasons: v.array(v.string()),
    engineVersion: v.string(),
    assessedAt: v.number(),
  })
    .index("by_user_opportunity", ["userId", "opportunityId"])
    .index("by_user_status", ["userId", "status"])
    .index("by_user_score", ["userId", "relevanceScore"])
    .index("by_opportunity", ["opportunityId"]),

  savedOpportunities: defineTable({
    userId: v.string(),
    opportunityId: v.id("opportunities"),
    savedAt: v.number(),
    watchEnabled: v.boolean(),
    watchCadence: watchCadence,
    note: v.optional(v.string()),
  })
    .index("by_user_saved", ["userId", "savedAt"])
    .index("by_user_opportunity", ["userId", "opportunityId"])
    .index("by_opportunity_watchers", ["opportunityId", "watchEnabled"]),

  applications: defineTable({
    userId: v.string(),
    opportunityId: v.id("opportunities"),
    stage: applicationStage,
    submittedAt: v.optional(v.number()),
    notes: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user_stage", ["userId", "stage"])
    .index("by_user_updated", ["userId", "updatedAt"])
    .index("by_user_opportunity", ["userId", "opportunityId"]),

  applicationTasks: defineTable({
    applicationId: v.id("applications"),
    userId: v.string(),
    title: v.string(),
    description: v.optional(v.string()),
    type: applicationTaskType,
    dueAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    order: v.number(),
  })
    .index("by_application", ["applicationId", "order"])
    .index("by_user_due", ["userId", "dueAt"]),

  notifications: defineTable({
    userId: v.string(),
    type: notificationType,
    title: v.string(),
    body: v.string(),
    href: v.optional(v.string()),
    readAt: v.optional(v.number()),
    createdAt: v.number(),
    metadata: v.optional(notificationMetadata),
  })
    .index("by_user_created", ["userId", "createdAt"])
    .index("by_user_unread", ["userId", "readAt"]),

  notificationPreferences: defineTable({
    userId: v.string(),
    emailEnabled: v.boolean(),
    inAppEnabled: v.boolean(),
    opportunityAlerts: v.optional(v.boolean()),
    weeklyDigestEnabled: v.optional(v.boolean()),
    digestFrequency: v.optional(v.string()),
    telegramEnabled: v.boolean(),
    telegramChatId: v.optional(v.string()),
    whatsappEnabled: v.boolean(),
    whatsappNumber: v.optional(v.string()),
    deadlineLeadDays: v.array(v.number()),
    quietHoursStart: v.optional(v.string()),
    quietHoursEnd: v.optional(v.string()),
    timezone: v.string(),
    unsubscribedAt: v.optional(v.number()),
  }).index("by_user", ["userId"]),

  profileDocuments: defineTable({
    userId: v.string(),
    kind: v.string(),
    fileName: v.string(),
    storageId: v.id("_storage"),
    mimeType: v.string(),
    sizeBytes: v.number(),
    status: v.string(),
    extractedText: v.optional(v.string()),
    analysis: v.optional(v.any()),
    confirmedAt: v.optional(v.number()),
    createdAt: v.number(),
  }).index("by_user", ["userId"]),

  researchThreads: defineTable({
    userId: v.string(),
    title: v.string(),
    lastMessagePreview: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_user_updated", ["userId", "updatedAt"]),

  researchMessages: defineTable({
    threadId: v.id("researchThreads"),
    userId: v.string(),
    clientId: v.optional(v.string()),
    role: researchRole,
    parts: v.array(researchMessagePart),
    createdAt: v.number(),
  })
    .index("by_thread_created", ["threadId", "createdAt"])
    .index("by_thread_client", ["threadId", "clientId"])
    .index("by_user", ["userId"]),

  ingestionJobs: defineTable({
    userId: v.optional(v.string()),
    sourceUrl: v.string(),
    kind: ingestionJobKind,
    status: ingestionJobStatus,
    opportunityId: v.optional(v.id("opportunities")),
    error: v.optional(v.string()),
    inngestRunId: v.optional(v.string()),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_user_created", ["userId", "createdAt"])
    .index("by_status", ["status"])
    .index("by_opportunity", ["opportunityId"]),

  aiRuns: defineTable({
    userId: v.optional(v.string()),
    task: v.string(),
    model: v.string(),
    provider: v.string(),
    promptTokens: v.optional(v.number()),
    completionTokens: v.optional(v.number()),
    latencyMs: v.optional(v.number()),
    outcome: aiRunOutcome,
    createdAt: v.number(),
  })
    .index("by_user_created", ["userId", "createdAt"])
    .index("by_created", ["createdAt"]),

  researchQuota: defineTable({
    key: v.string(),
    period: v.string(), // "day" | "month"
    count: v.number(),
    updatedAt: v.number(),
  }).index("by_key_period", ["key", "period"]),
});
