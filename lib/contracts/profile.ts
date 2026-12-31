import { z } from "zod";

export const educationLevelSchema = z.enum([
  "secondary",
  "undergraduate",
  "postgraduate",
  "graduate",
  "other",
]);

export type EducationLevel = z.infer<typeof educationLevelSchema>;

export const profileDraftSchema = z.object({
  displayName: z.string().trim().min(2, "Name is too short").max(80),
  headline: z.string().trim().max(120).optional().or(z.literal("")),
  countryOfResidence: z.string().trim().min(2, "Country is required"),
  nationality: z.string().trim().min(2, "Nationality is required"),
  dateOfBirth: z.string().trim().optional().or(z.literal("")),
  educationLevel: educationLevelSchema,
  fieldOfStudy: z.string().trim().min(2, "Field of study is required"),
  graduationYear: z.number().int().min(1950).max(2100).optional(),
  institution: z.string().trim().max(160).optional().or(z.literal("")),
  skills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  interests: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  experienceYears: z.number().min(0).max(60).optional(),
  // Free-form goals: accept any length. Downstream scoring smart-slices a
  // bounded window; storage is Convex strings (well within document limits).
  careerGoals: z.string().trim().min(10, "Tell us a bit more about your goals"),
  entrepreneurshipInterests: z
    .array(z.string().trim().min(1).max(80))
    .max(20)
    .default([]),
  preferredCategories: z.array(z.string().trim().min(1)).max(20).default([]),
  preferredFunding: z.array(z.string().trim().min(1)).max(20).default([]),
  preferredLocations: z.array(z.string().trim().min(1)).max(30).default([]),
  preferredWorkModes: z.array(z.string().trim().min(1)).max(10).default([]),
  // Full-vision onboarding long-tail (validated loosely; the flow owns shape).
  extras: z.record(z.string(), z.unknown()).optional(),
});

export type ProfileDraft = z.infer<typeof profileDraftSchema>;

export const onboardingStepSchemas = {
  identity: profileDraftSchema.pick({
    displayName: true,
    countryOfResidence: true,
    nationality: true,
    dateOfBirth: true,
  }),
  education: profileDraftSchema.pick({
    educationLevel: true,
    fieldOfStudy: true,
    graduationYear: true,
    institution: true,
  }),
  skills: profileDraftSchema.pick({
    skills: true,
    interests: true,
    experienceYears: true,
  }),
  goals: profileDraftSchema.pick({
    careerGoals: true,
    entrepreneurshipInterests: true,
    preferredCategories: true,
    preferredFunding: true,
    preferredLocations: true,
    preferredWorkModes: true,
  }),
} as const;
