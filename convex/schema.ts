import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Better Auth component owns auth tables via convex.config.ts.
// Product tables are added incrementally by phase.

export const educationLevels = v.union(
  v.literal("secondary"),
  v.literal("undergraduate"),
  v.literal("postgraduate"),
  v.literal("graduate"),
  v.literal("other"),
);

export const profileDraftFields = {
  displayName: v.optional(v.string()),
  headline: v.optional(v.string()),
  countryOfResidence: v.optional(v.string()),
  nationality: v.optional(v.string()),
  dateOfBirth: v.optional(v.string()),
  educationLevel: v.optional(educationLevels),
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
};

export default defineSchema({
  profiles: defineTable({
    userId: v.string(),
    displayName: v.string(),
    headline: v.optional(v.string()),
    countryOfResidence: v.string(),
    nationality: v.string(),
    dateOfBirth: v.optional(v.string()),
    educationLevel: educationLevels,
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
});
