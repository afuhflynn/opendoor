"use node";

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";

export const syncProfile = internalAction({
  args: { userId: v.string() },
  returns: v.object({
    ok: v.boolean(),
    skipped: v.optional(v.boolean()),
    reason: v.optional(v.string()),
  }),
  handler: async (
    ctx,
    args,
  ): Promise<{ ok: boolean; skipped?: boolean; reason?: string }> => {
    const profile = (await ctx.runQuery(internal.service.getProfileByUserId, {
      userId: args.userId,
    })) as {
      displayName?: string;
      countryOfResidence?: string;
      nationality?: string;
      educationLevel?: string;
      fieldOfStudy?: string;
      careerGoals?: string;
      interests?: string[];
      skills?: string[];
      preferredCategories?: string[];
      preferredFunding?: string[];
      preferredLocations?: string[];
      preferredWorkModes?: string[];
    } | null;
    if (!profile) return { ok: false, skipped: true, reason: "no_profile" };
    const { syncProfileMemory } = await import("../lib/memory/supermemory");
    return await syncProfileMemory({
      userId: args.userId,
      displayName: profile.displayName,
      countryOfResidence: profile.countryOfResidence,
      nationality: profile.nationality,
      educationLevel: profile.educationLevel,
      fieldOfStudy: profile.fieldOfStudy,
      careerGoals: profile.careerGoals,
      interests: profile.interests,
      skills: profile.skills,
      preferredCategories: profile.preferredCategories,
      preferredFunding: profile.preferredFunding,
      preferredLocations: profile.preferredLocations,
      preferredWorkModes: profile.preferredWorkModes,
    });
  },
});

export const deleteUserMemoryAction = internalAction({
  args: { userId: v.string() },
  returns: v.object({
    ok: v.boolean(),
    skipped: v.optional(v.boolean()),
    reason: v.optional(v.string()),
  }),
  handler: async (_ctx, args) => {
    const { deleteUserMemory } = await import("../lib/memory/supermemory");
    return await deleteUserMemory(args.userId);
  },
});
