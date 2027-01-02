"use node";

import { v } from "convex/values";
import { internal } from "./_generated/api";
import { internalAction } from "./_generated/server";
import { authComponent } from "./auth";

export const getDispatchContext = internalAction({
  args: {
    notificationId: v.id("notifications"),
  },
  returns: v.union(
    v.null(),
    v.object({
      notification: v.any(),
      prefs: v.any(),
      email: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, args): Promise<{ notification: any; prefs: any; email: string | null } | null> => {
    const row: any = await ctx.runQuery(internal.service.getNotificationById, {
      notificationId: args.notificationId,
    });
    if (!row) return null;

    const prefs: any = await ctx.runQuery(internal.service.getNotificationPrefs, {
      userId: row.userId,
    });

    let email: string | null = null;
    try {
      // @convex-dev/better-auth exposes getAnyUserById in newer versions;
      // fall back to adapter lookup.
      const anyClient = authComponent as any;
      if (typeof anyClient.getAnyUserById === "function") {
        const user = await anyClient.getAnyUserById(ctx, row.userId);
        email = (user as { email?: string } | null)?.email ?? null;
      } else {
        const found = await anyClient.adapter(ctx).findOne({
          model: "user",
          where: [{ field: "_id", value: row.userId }],
        });
        email = (found as { email?: string } | null)?.email ?? null;
      }
    } catch {
      email = null;
    }

    return { notification: row, prefs, email };
  },
});
