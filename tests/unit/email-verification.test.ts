import { describe, expect, it } from "vitest";
import {
  getAuthErrorInfo,
  isEmailNotVerifiedError,
  otpErrorMessage,
} from "@/lib/auth/auth-errors";
import { verificationEmailTemplate } from "@/lib/notifications/email";

describe("verification email template", () => {
  const url =
    "http://localhost:3000/verify-email?email=user%40example.com&code=123456";
  const code = "123456";

  it("puts the code in the subject, html, and text", () => {
    const template = verificationEmailTemplate({ url, code });
    expect(template.subject).toContain(code);
    expect(template.html).toContain(code);
    expect(template.text).toContain(code);
  });

  it("includes the verification link", () => {
    const template = verificationEmailTemplate({ url, code });
    expect(template.html).toContain(`href="${url.replace(/&/g, "&amp;")}"`);
    expect(template.text).toContain(url);
  });

  it("escapes html-unsafe url characters", () => {
    const template = verificationEmailTemplate({ url, code });
    expect(template.html).toContain("&amp;");
    expect(template.html).not.toContain(
      'href="http://localhost:3000/verify-email?email=user%40example.com&code=123456"',
    );
  });

  it("states the expiry window", () => {
    const template = verificationEmailTemplate({ url, code });
    expect(template.html).toContain("expire in 10 minutes");
    expect(template.text).toContain("expire in 10 minutes");
  });
});

describe("auth error helpers", () => {
  it("extracts code and message", () => {
    const info = getAuthErrorInfo({
      code: "EMAIL_NOT_VERIFIED",
      message: "Email not verified",
    });
    expect(info).toEqual({
      code: "EMAIL_NOT_VERIFIED",
      message: "Email not verified",
    });
  });

  it("detects the email-not-verified error", () => {
    expect(
      isEmailNotVerifiedError({
        code: "EMAIL_NOT_VERIFIED",
        message: "Email not verified",
      }),
    ).toBe(true);
    expect(isEmailNotVerifiedError({ message: "Email not verified" })).toBe(
      true,
    );
    expect(
      isEmailNotVerifiedError({ code: "INVALID_EMAIL", message: "Bad" }),
    ).toBe(false);
    expect(isEmailNotVerifiedError(null)).toBe(false);
  });

  it("maps OTP error codes to messages", () => {
    expect(otpErrorMessage({ code: "OTP_EXPIRED" })).toContain("expired");
    expect(otpErrorMessage({ code: "INVALID_OTP" })).toContain("incorrect");
    expect(otpErrorMessage({ code: "TOO_MANY_ATTEMPTS" })).toContain(
      "Too many",
    );
    expect(otpErrorMessage({ code: "SOMETHING" })).toBeNull();
    expect(otpErrorMessage(null)).toBeNull();
  });
});
