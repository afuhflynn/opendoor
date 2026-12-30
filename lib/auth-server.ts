import { convexBetterAuthNextJs } from "@convex-dev/better-auth/nextjs";

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL ?? "";
const convexSiteUrl =
  process.env.NEXT_PUBLIC_CONVEX_SITE_URL ?? process.env.CONVEX_SITE_URL ?? "";

export const isAuthServerConfigured = Boolean(convexUrl && convexSiteUrl);

export const authServer = isAuthServerConfigured
  ? convexBetterAuthNextJs({
      convexUrl,
      convexSiteUrl,
    })
  : null;

export function getAuthServer() {
  if (!authServer) {
    throw new Error(
      "Better Auth server is not configured. Set NEXT_PUBLIC_CONVEX_URL and NEXT_PUBLIC_CONVEX_SITE_URL.",
    );
  }
  return authServer;
}
