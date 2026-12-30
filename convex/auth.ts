import { createClient, type GenericCtx } from "@convex-dev/better-auth";
import { convex } from "@convex-dev/better-auth/plugins";
import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins/email-otp";
import {
  getEmailFromAddress,
  resetPasswordEmailTemplate,
  verificationEmailTemplate,
} from "../lib/notifications/email";
import { components } from "./_generated/api";
import type { DataModel } from "./_generated/dataModel";
import { query } from "./_generated/server";
import authConfig from "./auth.config";

const siteUrl = process.env.SITE_URL ?? "http://localhost:3000";
const VERIFICATION_EXPIRES_IN_SECONDS = 10 * 60; // 10 minutes for code and link

async function sendResendEmail(payload: {
  to: string;
  subject: string;
  html: string;
  text: string;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("[email] RESEND_API_KEY missing; skipped email", {
      to: payload.to,
      subject: payload.subject,
    });
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: getEmailFromAddress(),
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    console.error("[email] Resend send failed", {
      status: response.status,
      body: body.slice(0, 500),
      to: payload.to,
    });
  }
}

export const authComponent = createClient<DataModel>(components.betterAuth);

export const createAuth = (ctx: GenericCtx<DataModel>) => {
  return betterAuth({
    baseURL: siteUrl,
    trustedOrigins: [siteUrl],
    database: authComponent.adapter(ctx),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      sendResetPassword: async ({ user, url }) => {
        const template = resetPasswordEmailTemplate(url);
        await sendResendEmail({ to: user.email, ...template });
      },
    },
    emailVerification: {
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: true,
      expiresIn: VERIFICATION_EXPIRES_IN_SECONDS,
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: VERIFICATION_EXPIRES_IN_SECONDS,
        allowedAttempts: 5,
        storeOTP: "hashed",
        disableSignUp: true,
        overrideDefaultEmailVerification: true,
        sendVerificationOTP: async ({ email, otp, type }) => {
          if (type !== "email-verification") {
            console.warn("[auth] email-otp: skipped unsupported OTP type", {
              type,
            });
            return;
          }
          // The email carries BOTH the 6-digit code (recognized by email
          // clients as a one-time code) and a link that verifies the same
          // code via the /verify-email page.
          const url = `${siteUrl}/verify-email?email=${encodeURIComponent(email)}&code=${encodeURIComponent(otp)}`;
          const template = verificationEmailTemplate({
            url,
            code: otp,
            expiresInMinutes: VERIFICATION_EXPIRES_IN_SECONDS / 60,
          });
          await sendResendEmail({ to: email, ...template });
        },
      }),
      convex({ authConfig }),
    ],
  });
};

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const user = await authComponent.safeGetAuthUser(ctx);
    // Users must have a verified email before their identity is exposed,
    // even if a stale session exists.
    if (!user || !user.emailVerified) return null;
    return user;
  },
});
