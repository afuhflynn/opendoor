import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireCurrentUserId } from "./lib/auth";

/**
 * Onboarding document storage (CV, transcript, certificates, portfolio).
 * Files are uploaded directly to Convex storage; only metadata + optional
 * extracted text are persisted in profileDocuments.
 */

export const generateUploadUrl = mutation({
  args: {},
  returns: v.string(),
  handler: async (ctx) => {
    await requireCurrentUserId(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

export const addDocument = mutation({
  args: {
    kind: v.string(),
    fileName: v.string(),
    storageId: v.id("_storage"),
    mimeType: v.string(),
    sizeBytes: v.number(),
    extractedText: v.optional(v.string()),
  },
  returns: v.id("profileDocuments"),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    return await ctx.db.insert("profileDocuments", {
      userId,
      kind: args.kind,
      fileName: args.fileName,
      storageId: args.storageId,
      mimeType: args.mimeType,
      sizeBytes: args.sizeBytes,
      status: args.extractedText ? "analyzed" : "uploaded",
      extractedText: args.extractedText,
      createdAt: Date.now(),
    });
  },
});

export const listDocuments = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("profileDocuments"),
      kind: v.string(),
      fileName: v.string(),
      mimeType: v.string(),
      sizeBytes: v.number(),
      status: v.string(),
      createdAt: v.number(),
    }),
  ),
  handler: async (ctx) => {
    const userId = await requireCurrentUserId(ctx);
    const docs = await ctx.db
      .query("profileDocuments")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(50);
    return docs.map((doc) => ({
      _id: doc._id,
      kind: doc.kind,
      fileName: doc.fileName,
      mimeType: doc.mimeType,
      sizeBytes: doc.sizeBytes,
      status: doc.status,
      createdAt: doc.createdAt,
    }));
  },
});

export const deleteDocument = mutation({
  args: { documentId: v.id("profileDocuments") },
  returns: v.null(),
  handler: async (ctx, args) => {
    const userId = await requireCurrentUserId(ctx);
    const doc = await ctx.db.get(args.documentId);
    if (!doc || doc.userId !== userId) return null;
    await ctx.storage.delete(doc.storageId).catch(() => {});
    await ctx.db.delete(args.documentId);
    return null;
  },
});
