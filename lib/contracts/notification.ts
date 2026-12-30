import { z } from "zod";

export const notificationTypeSchema = z.enum([
  "deadline_soon",
  "source_changed",
  "new_match",
  "match_drop_ready",
  "onboarding_followup",
  "system",
]);

export type NotificationType = z.infer<typeof notificationTypeSchema>;

export const notificationPreferencesSchema = z.object({
  emailEnabled: z.boolean().default(true),
  inAppEnabled: z.boolean().default(true),
  telegramEnabled: z.boolean().default(false),
  telegramChatId: z.string().trim().max(120).optional(),
  whatsappEnabled: z.boolean().default(false),
  whatsappNumber: z.string().trim().max(40).optional(),
  deadlineLeadDays: z
    .array(z.number().int().min(0).max(30))
    .max(10)
    .default([7, 3, 1]),
  quietHoursStart: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  quietHoursEnd: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  timezone: z.string().trim().min(1).max(80).default("UTC"),
});

export type NotificationPreferencesInput = z.infer<
  typeof notificationPreferencesSchema
>;

export const updateNotificationPreferencesSchema =
  notificationPreferencesSchema.partial();

export type UpdateNotificationPreferencesInput = z.infer<
  typeof updateNotificationPreferencesSchema
>;
