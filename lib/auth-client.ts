import { convexClient } from "@convex-dev/better-auth/client/plugins";
import { emailOTPClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL:
    typeof window === "undefined"
      ? (process.env.SITE_URL ?? "http://localhost:3000")
      : window.location.origin,
  plugins: [convexClient(), emailOTPClient()],
});
