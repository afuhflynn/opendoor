export const PROTECTED_PREFIXES = [
  "/dashboard",
  "/onboarding",
  "/applications",
  "/saved",
  "/watch",
  "/research",
  "/profile",
  "/settings",
  "/review",
] as const;

export const AUTH_PAGES = [
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
] as const;

export function matchesPrefix(pathname: string, prefixes: readonly string[]) {
  return prefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Personalized surfaces that require a COMPLETED onboarding profile.
 * `/opportunities` (+ detail) stay public and browsable; save/apply actions
 * route through sign-in → onboarding → back. `/onboarding` itself is excluded.
 */
export const ONBOARDING_GATED_PREFIXES = [
  "/dashboard",
  "/applications",
  "/saved",
  "/watch",
  "/research",
  "/profile",
  "/settings",
  "/review",
] as const;

export function isProtectedPath(pathname: string) {
  return matchesPrefix(pathname, PROTECTED_PREFIXES);
}

export function requiresOnboarding(pathname: string) {
  return matchesPrefix(pathname, ONBOARDING_GATED_PREFIXES);
}

/** Public catalogue surfaces (no account / no completed profile needed). */
export function isPublicCataloguePath(pathname: string) {
  return (
    pathname === "/opportunities" || pathname.startsWith("/opportunities/")
  );
}

export function isAuthPage(pathname: string) {
  return (AUTH_PAGES as readonly string[]).includes(pathname);
}
