export type AuthErrorInfo = {
  code?: string;
  message?: string;
};

export function getAuthErrorInfo(error: unknown): AuthErrorInfo {
  if (typeof error !== "object" || error === null) return {};
  const candidate = error as {
    code?: unknown;
    message?: unknown;
  };
  return {
    code: typeof candidate.code === "string" ? candidate.code : undefined,
    message:
      typeof candidate.message === "string" ? candidate.message : undefined,
  };
}

export function isEmailNotVerifiedError(error: unknown): boolean {
  const info = getAuthErrorInfo(error);
  return (
    info.code === "EMAIL_NOT_VERIFIED" ||
    (typeof info.message === "string" &&
      info.message.includes("Email not verified"))
  );
}

export function otpErrorMessage(error: unknown): string | null {
  const info = getAuthErrorInfo(error);
  switch (info.code) {
    case "OTP_EXPIRED":
      return "That code has expired. Request a new code.";
    case "INVALID_OTP":
      return "That code is incorrect.";
    case "TOO_MANY_ATTEMPTS":
      return "Too many attempts. Request a new code.";
    default:
      return info.message ?? null;
  }
}
