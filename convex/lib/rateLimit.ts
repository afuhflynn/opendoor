import { MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError } from "convex/values";
import { components } from "../_generated/api";
import type { MutationCtx } from "../_generated/server";

export const rateLimiter = new RateLimiter(components.rateLimiter, {
  savedToggle: { kind: "token bucket", rate: 30, period: MINUTE, capacity: 15 },
  applicationWrite: {
    kind: "token bucket",
    rate: 30,
    period: MINUTE,
    capacity: 15,
  },
  taskWrite: { kind: "token bucket", rate: 60, period: MINUTE, capacity: 30 },
  assessmentRecompute: { kind: "fixed window", rate: 10, period: MINUTE },
  researchMessage: {
    kind: "token bucket",
    rate: 20,
    period: MINUTE,
    capacity: 10,
  },
  researchThread: {
    kind: "token bucket",
    rate: 20,
    period: MINUTE,
    capacity: 10,
  },
  researchWeb: {
    kind: "token bucket",
    rate: 1,
    period: MINUTE,
    capacity: 5,
  },
});

export type RateLimitName =
  | "savedToggle"
  | "applicationWrite"
  | "taskWrite"
  | "assessmentRecompute"
  | "researchMessage"
  | "researchThread"
  | "researchWeb";

export async function enforceRateLimit(
  ctx: MutationCtx,
  name: RateLimitName,
  key: string,
) {
  const status = await rateLimiter.limit(ctx, name, { key });
  if (!status.ok) {
    throw new ConvexError({
      code: "RATE_LIMITED",
      message: "Too many requests. Please try again shortly.",
      retryAfter: status.retryAfter,
    });
  }
}
