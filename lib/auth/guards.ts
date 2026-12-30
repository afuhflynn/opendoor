import "server-only";

import { redirect } from "next/navigation";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { authServer } from "@/lib/auth-server";

/**
 * Server-side guard for personalized pages.
 *
 * The proxy only does an optimistic cookie check (it cannot read Convex).
 * This guard performs the real checks: valid Better Auth token AND a
 * completed onboarding profile. It is the no-flash counterpart to the
 * client `OnboardingGate` in the app shell.
 *
 * @param nextPath local path to return to after sign-in / onboarding.
 */
export async function requireOnboarded(
  nextPath: string,
): Promise<Doc<"profiles"> | null> {
  if (!authServer) return null;

  const token = await authServer.getToken().catch(() => null);
  if (!token) {
    redirect(`/sign-in?next=${encodeURIComponent(nextPath)}`);
  }

  const profile = await authServer
    .fetchAuthQuery(api.profiles.getMine, {})
    .catch(() => null);

  if (!profile || !profile.onboardingCompletedAt) {
    redirect(`/onboarding?next=${encodeURIComponent(nextPath)}`);
  }

  return profile;
}

/** Lighter guard for pages that need a user but not a complete profile. */
export async function requireUser(
  nextPath: string,
): Promise<Doc<"profiles"> | null> {
  if (!authServer) return null;

  const token = await authServer.getToken().catch(() => null);
  if (!token) {
    redirect(`/sign-in?next=${encodeURIComponent(nextPath)}`);
  }

  return authServer.fetchAuthQuery(api.profiles.getMine, {}).catch(() => null);
}
