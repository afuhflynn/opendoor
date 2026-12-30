import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { mutation, query } from "./_generated/server";
import { recomputeAssessmentsForUser } from "./lib/assessments";
import { getCurrentUserId, requireCurrentUserId } from "./lib/auth";
import { profileDraftFields } from "./schema";

const educationLevel = v.union(
  v.literal("secondary"),
  v.literal("undergraduate"),
  v.literal("postgraduate"),
  v.literal("graduate"),
  v.literal("other"),
);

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
};

const profileDoc = v.object({
  _id: v.id("profiles"),
  _creationTime: v.number(),
  userId: v.string(),
  ...profileFields,
  onboardingCompletedAt: v.optional(v.number()),
  firstMatchDropAt: v.optional(v.number()),
  createdAt: v.number(),
  updatedAt: v.number(),
});

function cleanOptionalString(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

function normalizeProfileInput(args: {
  displayName: string;
  headline?: string;
  countryOfResidence: string;
  nationality: string;
  dateOfBirth?: string;
  educationLevel:
    | "secondary"
    | "undergraduate"
    | "postgraduate"
    | "graduate"
    | "other";
  fieldOfStudy: string;
  graduationYear?: number;
  institution?: string;
  skills: string[];
  interests: string[];
  experienceYears?: number;
  careerGoals: string;
  entrepreneurshipInterests: string[];
  preferredCategories: string[];
  preferredFunding: string[];
  preferredLocations: string[];
  preferredWorkModes: string[];
}) {
  return {
    displayName: args.displayName.trim(),
    headline: cleanOptionalString(args.headline),
    countryOfResidence: args.countryOfResidence.trim(),
    nationality: args.nationality.trim(),
    dateOfBirth: cleanOptionalString(args.dateOfBirth),
    educationLevel: args.educationLevel,
    fieldOfStudy: args.fieldOfStudy.trim(),
    graduationYear: args.graduationYear,
    institution: cleanOptionalString(args.institution),
    skills: args.skills.map((s) => s.trim()).filter(Boolean),
    interests: args.interests.map((s) => s.trim()).filter(Boolean),
    experienceYears: args.experienceYears,
    careerGoals: args.careerGoals.trim(),
    entrepreneurshipInterests: args.entrepreneurshipInterests
      .map((s) => s.trim())
      .filter(Boolean),
    preferredCategories: args.preferredCategories
      .map((s) => s.trim())
      .filter(Boolean),
    preferredFunding: args.preferredFunding
      .map((s) => s.trim())
      .filter(Boolean),
    preferredLocations: args.preferredLocations
      .map((s) => s.trim())
      .filter(Boolean),
    preferredWorkModes: args.preferredWorkModes
      .map((s) => s.trim())
      .filter(Boolean),
  };
}

export const getMine = query({
  args: {},
  returns: v.union(profileDoc, v.null()),
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    return profile ?? null;
  },
});

export const upsert = mutation({
  args: profileFields,
  returns: v.id("profiles"),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const now = Date.now();
    const data = normalizeProfileInput(args);
    const existing = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    let profileId: Id<"profiles">;
    if (existing) {
      await ctx.db.patch(existing._id, { ...data, updatedAt: now });
      profileId = existing._id;
    } else {
      profileId = await ctx.db.insert("profiles", {
        userId,
        ...data,
        createdAt: now,
        updatedAt: now,
      });
    }

    if (process.env.SUPERMEMORY_API_KEY) {
      const memory = await ctx.db
        .query("userMemory")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
      if (memory) {
        await ctx.db.patch(memory._id, { status: "pending", context: [] });
      }
      await ctx.scheduler.runAfter(0, internal.memory.sync, { userId });
    }
    await recomputeAssessmentsForUser(ctx, userId, now);
    return profileId;
  },
});

export const completeOnboarding = mutation({
  args: profileFields,
  returns: v.object({
    profileId: v.id("profiles"),
    firstMatchDropAt: v.number(),
  }),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const now = Date.now();
    const data = normalizeProfileInput(args);
    const existing = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    const firstMatchDropAt =
      existing?.firstMatchDropAt ?? now + 24 * 60 * 60 * 1000;
    const onboardingCompletedAt = existing?.onboardingCompletedAt ?? now;

    let profileId: Id<"profiles">;
    if (existing) {
      await ctx.db.patch(existing._id, {
        ...data,
        onboardingCompletedAt,
        firstMatchDropAt,
        updatedAt: now,
      });
      profileId = existing._id;
    } else {
      profileId = await ctx.db.insert("profiles", {
        userId,
        ...data,
        onboardingCompletedAt,
        firstMatchDropAt,
        createdAt: now,
        updatedAt: now,
      });
    }

    const existingDraft = await ctx.db
      .query("profileDrafts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (existingDraft) await ctx.db.delete(existingDraft._id);

    if (process.env.SUPERMEMORY_API_KEY) {
      const memory = await ctx.db
        .query("userMemory")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .first();
      if (memory) {
        await ctx.db.patch(memory._id, { status: "pending", context: [] });
      }
      await ctx.scheduler.runAfter(0, internal.memory.sync, { userId });
    }
    await recomputeAssessmentsForUser(ctx, userId, now);
    return { profileId, firstMatchDropAt };
  },
});

export const getMyDraft = query({
  args: {},
  returns: v.union(v.object(profileDraftFields), v.null()),
  handler: async (ctx) => {
    const userId = await getCurrentUserId(ctx);
    if (!userId) return null;
    const draft = await ctx.db
      .query("profileDrafts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    return draft?.draft ?? null;
  },
});

export const saveDraft = mutation({
  args: {
    draft: v.object(profileDraftFields),
  },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const now = Date.now();
    const existing = await ctx.db
      .query("profileDrafts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, { draft: args.draft, updatedAt: now });
    } else {
      await ctx.db.insert("profileDrafts", {
        userId,
        draft: args.draft,
        updatedAt: now,
      });
    }
    return null;
  },
});

export const clearMyDraft = mutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const existing = await ctx.db
      .query("profileDrafts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (existing) await ctx.db.delete(existing._id);
    return null;
  },
});
