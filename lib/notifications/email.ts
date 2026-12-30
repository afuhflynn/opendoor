export type EmailPayload = {
  to: string;
  subject: string;
  html: string;
  text: string;
};

export function getEmailFromAddress() {
  return process.env.EMAIL_FROM ?? "OpenDoor <onboarding@resend.dev>";
}

export function getSiteUrl() {
  return process.env.SITE_URL ?? "http://localhost:3000";
}

export type VerificationEmailTemplateInput = {
  url: string;
  code: string;
  expiresInMinutes?: number;
};

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function verificationEmailTemplate({
  url,
  code,
  expiresInMinutes = 10,
}: VerificationEmailTemplateInput) {
  const safeUrl = escapeHtml(url);
  const safeCode = code.replace(/[^0-9A-Za-z]/g, "");
  return {
    subject: `${safeCode} is your OpenDoor verification code`,
    html: `
      <div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;padding:24px;color:#131715;background:#FBF9F4">
        <p style="font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#5C625D;margin:0 0 16px">OpenDoor</p>
        <h1 style="font-size:32px;line-height:1.1;margin:0 0 16px">Verify your email</h1>
        <p style="font-size:16px;line-height:1.7;color:#5C625D;margin:0 0 24px">Confirm your email address so we can secure your account and send match-drop updates.</p>
        <p style="font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#5C625D;margin:0 0 8px">Your verification code</p>
        <p style="font-family:'Courier New',monospace;font-size:36px;line-height:1;letter-spacing:0.32em;color:#131715;font-weight:700;margin:0 0 8px">${safeCode}</p>
        <p style="font-size:13px;line-height:1.7;color:#5C625D;margin:0 0 24px">Your OpenDoor verification code is <strong>${safeCode}</strong>.</p>
        <p style="margin:0 0 24px">Or verify with one click:</p>
        <p style="margin:0 0 24px"><a href="${safeUrl}" style="display:inline-block;background:#C44B2B;color:#FFF8F2;padding:12px 18px;text-decoration:none;border-radius:6px">Verify email</a></p>
        <p style="font-size:13px;line-height:1.7;color:#5C625D;margin:0">This code and link expire in ${expiresInMinutes} minutes.</p>
        <p style="font-size:13px;line-height:1.7;color:#5C625D;margin:0">If you didn't create an OpenDoor account, you can ignore this email.</p>
      </div>
    `,
    text: `Verify your OpenDoor email

Your verification code is ${safeCode}.

Or verify with one click:
${url}

This code and link expire in ${expiresInMinutes} minutes.

If you didn't create an OpenDoor account, you can ignore this email.`,
  };
}

export function resetPasswordEmailTemplate(url: string) {
  return {
    subject: "Reset your OpenDoor password",
    html: `
      <div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;padding:24px;color:#131715;background:#FBF9F4">
        <p style="font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#5C625D;margin:0 0 16px">OpenDoor</p>
        <h1 style="font-size:32px;line-height:1.1;margin:0 0 16px">Reset your password</h1>
        <p style="font-size:16px;line-height:1.7;color:#5C625D;margin:0 0 24px">Use the link below to choose a new password for your OpenDoor account.</p>
        <p style="margin:0 0 24px"><a href="${url}" style="display:inline-block;background:#C44B2B;color:#FFF8F2;padding:12px 18px;text-decoration:none;border-radius:6px">Reset password</a></p>
        <p style="font-size:13px;line-height:1.7;color:#5C625D;margin:0">If you didn't request this, you can ignore this email.</p>
      </div>
    `,
    text: `Reset your OpenDoor password\n\n${url}\n\nIf you didn't request this, you can ignore this email.`,
  };
}
