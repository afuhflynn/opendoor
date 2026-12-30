import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { authComponent } from "./auth";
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
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return null;
    const userId = String(user._id);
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
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) {
      throw new ConvexError({
        code: "NOT_AUTHENTICATED",
        message: "Authentication required.",
      });
    }
    const userId = String(user._id);
    const now = Date.now();
    const data = normalizeProfileInput(args);
    const existing = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, { ...data, updatedAt: now });
      return existing._id;
    }

    return await ctx.db.insert("profiles", {
      userId,
      ...data,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const completeOnboarding = mutation({
  args: profileFields,
  returns: v.object({
    profileId: v.id("profiles"),
    firstMatchDropAt: v.number(),
  }),
  handler: async (ctx, args) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) {
      throw new ConvexError({
        code: "NOT_AUTHENTICATED",
        message: "Authentication required.",
      });
    }
    const userId = String(user._id);
    const now = Date.now();
    const data = normalizeProfileInput(args);
    const existing = await ctx.db
      .query("profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();

    const firstMatchDropAt =
      existing?.firstMatchDropAt ?? now + 24 * 60 * 60 * 1000;
    const onboardingCompletedAt = existing?.onboardingCompletedAt ?? now;

    if (existing) {
      await ctx.db.patch(existing._id, {
        ...data,
        onboardingCompletedAt,
        firstMatchDropAt,
        updatedAt: now,
      });
    } else {
      const profileId = await ctx.db.insert("profiles", {
        userId,
        ...data,
        onboardingCompletedAt,
        firstMatchDropAt,
        createdAt: now,
        updatedAt: now,
      });

      const existingDraft = await ctx.db
        .query("profileDrafts")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .unique();
      if (existingDraft) await ctx.db.delete(existingDraft._id);

      return { profileId, firstMatchDropAt };
    }

    const existingDraft = await ctx.db
      .query("profileDrafts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (existingDraft) await ctx.db.delete(existingDraft._id);

    return { profileId: existing._id, firstMatchDropAt };
  },
});

export const getMyDraft = query({
  args: {},
  returns: v.union(v.object(profileDraftFields), v.null()),
  handler: async (ctx) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) return null;
    const userId = String(user._id);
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
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) {
      throw new ConvexError({
        code: "NOT_AUTHENTICATED",
        message: "Authentication required.",
      });
    }
    const userId = String(user._id);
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
    const user = await authComponent.safeGetAuthUser(ctx);
    if (!user) {
      throw new ConvexError({
        code: "NOT_AUTHENTICATED",
        message: "Authentication required.",
      });
    }
    const userId = String(user._id);
    const existing = await ctx.db
      .query("profileDrafts")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (existing) await ctx.db.delete(existing._id);
    return null;
  },
});
