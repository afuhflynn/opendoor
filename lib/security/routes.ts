export const PROTECTED_PREFIXES = [
  "/dashboard",
  "/onboarding",
  "/applications",
  "/saved",
  "/watch",
  "/research",
  "/profile",
  "/settings",
  "/notifications",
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

export function isProtectedPath(pathname: string) {
  return matchesPrefix(pathname, PROTECTED_PREFIXES);
}

export function isAuthPage(pathname: string) {
  return (AUTH_PAGES as readonly string[]).includes(pathname);
}
