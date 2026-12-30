import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { authComponent } from "../auth";

type AuthCtx = QueryCtx | MutationCtx;

export async function getCurrentUserId(ctx: AuthCtx): Promise<string | null> {
  const userId = await resolveCurrentUserId(ctx);
  if (!userId) return null;
  const deletion = await ctx.db
    .query("accountDeletions")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .first();
  return deletion ? null : userId;
}

async function resolveCurrentUserId(ctx: AuthCtx): Promise<string | null> {
  // Test seam: convex-test provides identities via `withIdentity`, but cannot
  // run the Better Auth component. Production always verifies the session in
  // the Better Auth component.
  if (process.env.NODE_ENV === "test") {
    const identity = await ctx.auth.getUserIdentity();
    return identity?.subject ?? null;
  }
  const user = await authComponent.safeGetAuthUser(ctx);
  if (!user || !user.emailVerified) return null;
  return String(user._id);
}

export async function requireCurrentUserId(ctx: AuthCtx): Promise<string> {
  const userId = await getCurrentUserId(ctx);
  if (!userId) {
    throw new ConvexError({
      code: "NOT_AUTHENTICATED",
      message: "Authentication required.",
    });
  }
  return userId;
}
