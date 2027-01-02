import { v } from "convex/values";

export const educationLevel = v.union(
  v.literal("secondary"),
  v.literal("undergraduate"),
  v.literal("postgraduate"),
  v.literal("graduate"),
  v.literal("other"),
);

export const opportunityCategory = v.union(
  v.literal("scholarship"),
  v.literal("fellowship"),
  v.literal("grant"),
  v.literal("internship"),
  v.literal("hackathon"),
  v.literal("accelerator"),
  v.literal("competition"),
  v.literal("conference"),
  v.literal("job"),
  v.literal("other"),
);

export const locationScope = v.union(
  v.literal("cameroon"),
  v.literal("africa"),
  v.literal("worldwide"),
  v.literal("other"),
);

export const fundingType = v.union(
  v.literal("fully_funded"),
  v.literal("partially_funded"),
  v.literal("paid"),
  v.literal("unpaid"),
  v.literal("unknown"),
);

export const deadlineType = v.union(
  v.literal("fixed"),
  v.literal("rolling"),
  v.literal("open"),
  v.literal("unknown"),
);

export const opportunityStatus = v.union(
  v.literal("published"),
  v.literal("needs_review"),
  v.literal("closed"),
  v.literal("archived"),
);

export const verificationStatus = v.union(
  v.literal("verified"),
  v.literal("needs_review"),
  v.literal("unverified"),
);

export const nationalityRuleScope = v.union(
  v.literal("all"),
  v.literal("list"),
  v.literal("unknown"),
);

export const nationalityRules = v.object({
  scope: nationalityRuleScope,
  countries: v.array(v.string()),
});

export const opportunityRestriction = v.object({
  criterion: v.string(),
  requirement: v.string(),
  acceptedValues: v.optional(v.array(v.string())),
});

export const opportunityFields = {
  slug: v.string(),
  title: v.string(),
  organization: v.string(),
  category: opportunityCategory,
  summary: v.string(),
  description: v.string(),
  locationScope,
  countries: v.array(v.string()),
  workModes: v.array(v.string()),
  fundingType,
  fundingDetails: v.string(),
  benefits: v.array(v.string()),
  requiredDocuments: v.array(v.string()),
  educationLevels: v.array(v.string()),
  fieldsOfStudy: v.array(v.string()),
  ageMin: v.optional(v.number()),
  ageMax: v.optional(v.number()),
  experienceYearsMin: v.optional(v.number()),
  graduationYearMin: v.optional(v.number()),
  graduationYearMax: v.optional(v.number()),
  nationalityRules,
  restrictions: v.optional(v.array(opportunityRestriction)),
  deadlineType,
  deadlineAt: v.optional(v.number()),
  applicationUrl: v.string(),
  instructions: v.string(),
  status: opportunityStatus,
  verificationStatus,
  sourceId: v.optional(v.id("opportunitySources")),
  lastVerifiedAt: v.optional(v.number()),
  discoveredAt: v.number(),
  updatedAt: v.number(),
  isDemo: v.boolean(),
  searchText: v.string(),
};

export const opportunityInsertFields = {
  ...opportunityFields,
  searchText: v.optional(v.string()),
  discoveredAt: v.optional(v.number()),
  updatedAt: v.optional(v.number()),
};

export const opportunityDoc = v.object({
  _id: v.id("opportunities"),
  _creationTime: v.number(),
  ...opportunityFields,
});

export const opportunityUpdateFields = {
  slug: v.optional(v.string()),
  title: v.optional(v.string()),
  organization: v.optional(v.string()),
  category: v.optional(opportunityCategory),
  summary: v.optional(v.string()),
  description: v.optional(v.string()),
  locationScope: v.optional(locationScope),
  countries: v.optional(v.array(v.string())),
  workModes: v.optional(v.array(v.string())),
  fundingType: v.optional(fundingType),
  fundingDetails: v.optional(v.string()),
  benefits: v.optional(v.array(v.string())),
  requiredDocuments: v.optional(v.array(v.string())),
  educationLevels: v.optional(v.array(v.string())),
  fieldsOfStudy: v.optional(v.array(v.string())),
  ageMin: v.optional(v.number()),
  ageMax: v.optional(v.number()),
  experienceYearsMin: v.optional(v.number()),
  graduationYearMin: v.optional(v.number()),
  graduationYearMax: v.optional(v.number()),
  nationalityRules: v.optional(nationalityRules),
  restrictions: v.optional(v.array(opportunityRestriction)),
  deadlineType: v.optional(deadlineType),
  deadlineAt: v.optional(v.number()),
  applicationUrl: v.optional(v.string()),
  instructions: v.optional(v.string()),
  status: v.optional(opportunityStatus),
  verificationStatus: v.optional(verificationStatus),
  sourceId: v.optional(v.id("opportunitySources")),
  lastVerifiedAt: v.optional(v.number()),
  updatedAt: v.optional(v.number()),
  isDemo: v.optional(v.boolean()),
};

export const eligibilityStatus = v.union(
  v.literal("eligible"),
  v.literal("potentially_eligible"),
  v.literal("not_eligible"),
);

export const eligibilityCheckResult = v.union(
  v.literal("pass"),
  v.literal("fail"),
  v.literal("unknown"),
);

export const eligibilityCheck = v.object({
  criterion: v.string(),
  requirement: v.string(),
  userValue: v.optional(v.string()),
  result: eligibilityCheckResult,
  evidenceQuote: v.optional(v.string()),
  sourceUrl: v.optional(v.string()),
});

export const eligibilityAssessmentDoc = v.object({
  _id: v.id("eligibilityAssessments"),
  _creationTime: v.number(),
  userId: v.string(),
  opportunityId: v.id("opportunities"),
  status: eligibilityStatus,
  checks: v.array(eligibilityCheck),
  missingInfo: v.array(v.string()),
  relevanceScore: v.number(),
  relevanceReasons: v.array(v.string()),
  engineVersion: v.string(),
  assessedAt: v.number(),
});

export const assessmentWithOpportunity = v.object({
  assessment: eligibilityAssessmentDoc,
  opportunity: v.union(opportunityDoc, v.null()),
});

export const applicationStage = v.union(
  v.literal("preparing"),
  v.literal("submitted"),
  v.literal("interview"),
  v.literal("accepted"),
  v.literal("rejected"),
);

export const applicationTaskType = v.union(
  v.literal("document"),
  v.literal("action"),
  v.literal("reminder"),
);

export const watchCadence = v.union(v.literal("daily"), v.literal("weekly"));

export const savedOpportunityDoc = v.object({
  _id: v.id("savedOpportunities"),
  _creationTime: v.number(),
  userId: v.string(),
  opportunityId: v.id("opportunities"),
  savedAt: v.number(),
  watchEnabled: v.boolean(),
  watchCadence,
  note: v.optional(v.string()),
});

export const savedWithOpportunity = v.object({
  saved: savedOpportunityDoc,
  opportunity: opportunityDoc,
});

export const applicationDoc = v.object({
  _id: v.id("applications"),
  _creationTime: v.number(),
  userId: v.string(),
  opportunityId: v.id("opportunities"),
  stage: applicationStage,
  submittedAt: v.optional(v.number()),
  notes: v.string(),
  createdAt: v.number(),
  updatedAt: v.number(),
});

export const applicationTaskDoc = v.object({
  _id: v.id("applicationTasks"),
  _creationTime: v.number(),
  applicationId: v.id("applications"),
  userId: v.string(),
  title: v.string(),
  description: v.optional(v.string()),
  type: applicationTaskType,
  dueAt: v.optional(v.number()),
  completedAt: v.optional(v.number()),
  order: v.number(),
});

export const notificationType = v.union(
  v.literal("deadline_soon"),
  v.literal("source_changed"),
  v.literal("new_match"),
  v.literal("match_drop_ready"),
  v.literal("onboarding_followup"),
  v.literal("system"),
);

export const notificationDelivery = v.object({
  email: v.optional(
    v.union(
      v.literal("pending"),
      v.literal("sent"),
      v.literal("skipped"),
      v.literal("failed"),
    ),
  ),
  photon: v.optional(
    v.union(
      v.literal("pending"),
      v.literal("sent"),
      v.literal("skipped"),
      v.literal("failed"),
    ),
  ),
  emailSentAt: v.optional(v.number()),
  photonSentAt: v.optional(v.number()),
});

export const notificationMetadata = v.object({
  opportunityId: v.optional(v.id("opportunities")),
  applicationId: v.optional(v.id("applications")),
  ingestionJobId: v.optional(v.id("ingestionJobs")),
  extra: v.optional(v.string()),
  dedupeKey: v.optional(v.string()),
  delivery: v.optional(notificationDelivery),
});

export const applicationWithOpportunity = v.object({
  application: applicationDoc,
  opportunity: v.union(opportunityDoc, v.null()),
});

export const notificationDoc = v.object({
  _id: v.id("notifications"),
  _creationTime: v.number(),
  userId: v.string(),
  type: notificationType,
  title: v.string(),
  body: v.string(),
  href: v.optional(v.string()),
  readAt: v.optional(v.number()),
  createdAt: v.number(),
  metadata: v.optional(notificationMetadata),
});

export const notificationPreferencesDoc = v.object({
  _id: v.id("notificationPreferences"),
  _creationTime: v.number(),
  userId: v.string(),
  emailEnabled: v.boolean(),
  inAppEnabled: v.boolean(),
  telegramEnabled: v.boolean(),
  telegramChatId: v.optional(v.string()),
  whatsappEnabled: v.boolean(),
  whatsappNumber: v.optional(v.string()),
  deadlineLeadDays: v.array(v.number()),
  quietHoursStart: v.optional(v.string()),
  quietHoursEnd: v.optional(v.string()),
  timezone: v.string(),
  unsubscribedAt: v.optional(v.number()),
});

export const researchRole = v.union(
  v.literal("user"),
  v.literal("assistant"),
  v.literal("system"),
);

export const researchMessagePart = v.object({
  type: v.string(),
  text: v.optional(v.string()),
  toolCallId: v.optional(v.string()),
  toolName: v.optional(v.string()),
  state: v.optional(v.string()),
  inputJson: v.optional(v.string()),
  outputJson: v.optional(v.string()),
  errorText: v.optional(v.string()),
  approvalJson: v.optional(v.string()),
});

export const ingestionJobKind = v.union(
  v.literal("url"),
  v.literal("search"),
  v.literal("deep_research"),
  v.literal("watch_refresh"),
);

export const ingestionJobStatus = v.union(
  v.literal("queued"),
  v.literal("scraping"),
  v.literal("extracting"),
  v.literal("validating"),
  v.literal("needs_review"),
  v.literal("published"),
  v.literal("failed"),
);

export const aiRunOutcome = v.union(
  v.literal("ok"),
  v.literal("invalid_output"),
  v.literal("error"),
);
