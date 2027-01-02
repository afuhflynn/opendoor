import { z } from "zod";

export const EVENT_NAMES = {
  onboardingCompleted: "opendoor/onboarding.completed",
  profileUpdated: "opendoor/profile.updated",
  opportunitySubmit: "opendoor/opportunity.submit",
  opportunityPublished: "opendoor/opportunity.published",
  matchDropReady: "opendoor/match.drop.ready",
  watchRefresh: "opendoor/watch.refresh",
  deepResearchRequested: "opendoor/deep-research.requested",
  notificationRequested: "opendoor/notification.requested",
} as const;

export const onboardingCompletedEventSchema = z.object({
  userId: z.string().min(1),
  firstMatchDropAt: z.number().int(),
  completedAt: z.number().int(),
});

export type OnboardingCompletedEvent = z.infer<
  typeof onboardingCompletedEventSchema
>;

export const profileUpdatedEventSchema = z.object({
  userId: z.string().min(1),
  updatedAt: z.number().int(),
});

export type ProfileUpdatedEvent = z.infer<typeof profileUpdatedEventSchema>;

export const opportunitySubmitEventSchema = z.object({
  jobId: z.string().min(1),
  sourceUrl: z.string().url(),
  kind: z.enum(["url", "search", "deep_research", "watch_refresh"]),
  userId: z.string().min(1),
});

export type OpportunitySubmitEvent = z.infer<
  typeof opportunitySubmitEventSchema
>;

export const opportunityPublishedEventSchema = z.object({
  opportunityId: z.string().min(1),
  publishedAt: z.number().int(),
  sourceUrl: z.string().url().optional(),
});

export type OpportunityPublishedEvent = z.infer<
  typeof opportunityPublishedEventSchema
>;

export const matchDropReadyEventSchema = z.object({
  userId: z.string().min(1),
  firstMatchDropAt: z.number().int(),
  readyAt: z.number().int(),
});

export type MatchDropReadyEvent = z.infer<typeof matchDropReadyEventSchema>;

export const deepResearchRequestedEventSchema = z.object({
  userId: z.string().min(1),
  query: z.string().trim().min(3).max(500),
  threadId: z.string().min(1).optional(),
  requestId: z.string().min(1).optional(),
  maxCredits: z.number().int().min(1).max(50).optional(),
});

export type DeepResearchRequestedEvent = z.infer<
  typeof deepResearchRequestedEventSchema
>;

export const notificationRequestedEventSchema = z.object({
  notificationId: z.string().min(1),
  userId: z.string().min(1),
  type: z.enum([
    "deadline_soon",
    "new_match",
    "source_changed",
    "match_drop_ready",
    "onboarding_followup",
    "system",
  ]),
  title: z.string().min(1),
  body: z.string().min(1),
  href: z.string().optional(),
  dedupeKey: z.string().optional(),
});

export type NotificationRequestedEvent = z.infer<
  typeof notificationRequestedEventSchema
>;
