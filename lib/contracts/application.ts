import { z } from "zod";

export const applicationStageSchema = z.enum([
  "preparing",
  "submitted",
  "interview",
  "accepted",
  "rejected",
]);

export type ApplicationStage = z.infer<typeof applicationStageSchema>;

export const applicationTaskTypeSchema = z.enum([
  "document",
  "action",
  "reminder",
]);

export type ApplicationTaskType = z.infer<typeof applicationTaskTypeSchema>;

export const createApplicationSchema = z.object({
  opportunityId: z.string().min(1),
  notes: z.string().trim().max(5000).default(""),
});

export type CreateApplicationInput = z.infer<typeof createApplicationSchema>;

export const updateApplicationStageSchema = z.object({
  applicationId: z.string().min(1),
  stage: applicationStageSchema,
});

export type UpdateApplicationStageInput = z.infer<
  typeof updateApplicationStageSchema
>;

export const updateApplicationNotesSchema = z.object({
  applicationId: z.string().min(1),
  notes: z.string().trim().max(5000),
});

export type UpdateApplicationNotesInput = z.infer<
  typeof updateApplicationNotesSchema
>;

export const createApplicationTaskSchema = z.object({
  applicationId: z.string().min(1),
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional(),
  type: applicationTaskTypeSchema.default("action"),
  dueAt: z.number().int().optional(),
  order: z.number().int().min(0).optional(),
});

export type CreateApplicationTaskInput = z.infer<
  typeof createApplicationTaskSchema
>;

export const updateApplicationTaskSchema = z.object({
  taskId: z.string().min(1),
  title: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(1000).optional(),
  type: applicationTaskTypeSchema.optional(),
  dueAt: z.number().int().nullable().optional(),
  completed: z.boolean().optional(),
  order: z.number().int().min(0).optional(),
});

export type UpdateApplicationTaskInput = z.infer<
  typeof updateApplicationTaskSchema
>;
