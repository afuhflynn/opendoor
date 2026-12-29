import { ConvexError } from "convex/values";

export function requireUserId(userId: string | null | undefined): string {
  if (!userId) {
    throw new ConvexError({
      code: "NOT_AUTHENTICATED",
      message: "Authentication required.",
    });
  }
  return userId;
}

export function assertOwner(ownerUserId: string, userId: string) {
  if (ownerUserId !== userId) {
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "You do not have access to this resource.",
    });
  }
}
