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

export function isEmailConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export async function sendEmail(
  payload: EmailPayload,
): Promise<
  | { ok: true; id?: string; skipped?: false }
  | { ok: false; skipped: true; reason: string }
  | { ok: false; skipped?: false; reason: string }
> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    return { ok: false, skipped: true, reason: "RESEND_API_KEY missing" };
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: getEmailFromAddress(),
        to: [payload.to],
        subject: payload.subject,
        html: payload.html,
        text: payload.text,
      }),
    });
    const json = (await res.json().catch(() => null)) as {
      id?: string;
      message?: string;
    } | null;
    if (!res.ok) {
      return {
        ok: false,
        reason: json?.message ?? `Resend error (${res.status})`,
      };
    }
    return { ok: true, id: json?.id };
  } catch (error) {
    return {
      ok: false,
      reason: error instanceof Error ? error.message : String(error),
    };
  }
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

function layout(opts: {
  eyebrow: string;
  title: string;
  body: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footer?: string;
}) {
  const cta =
    opts.ctaLabel && opts.ctaUrl
      ? `<p style="margin:0 0 24px"><a href="${escapeHtml(opts.ctaUrl)}" style="display:inline-block;background:#C44B2B;color:#FFF8F2;padding:12px 18px;text-decoration:none;border-radius:6px">${escapeHtml(opts.ctaLabel)}</a></p>`
      : "";
  const footer = opts.footer
    ? `<p style="font-size:13px;line-height:1.7;color:#5C625D;margin:0">${opts.footer}</p>`
    : "";
  return `
      <div style="font-family:Georgia,serif;max-width:560px;margin:0 auto;padding:24px;color:#131715;background:#FBF9F4">
        <p style="font-size:12px;letter-spacing:0.18em;text-transform:uppercase;color:#5C625D;margin:0 0 16px">OpenDoor</p>
        <h1 style="font-size:32px;line-height:1.1;margin:0 0 16px">${escapeHtml(opts.title)}</h1>
        <p style="font-size:16px;line-height:1.7;color:#5C625D;margin:0 0 24px">${opts.body}</p>
        ${cta}
        ${footer}
      </div>`;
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
    text: `Verify your OpenDoor email\n\nYour verification code is ${safeCode}.\n\nOr verify with one click:\n${url}\n\nThis code and link expire in ${expiresInMinutes} minutes.\n\nIf you didn't create an OpenDoor account, you can ignore this email.`,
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
        <p style="margin:0 0 24px"><a href="${escapeHtml(url)}" style="display:inline-block;background:#C44B2B;color:#FFF8F2;padding:12px 18px;text-decoration:none;border-radius:6px">Reset password</a></p>
        <p style="font-size:13px;line-height:1.7;color:#5C625D;margin:0">If you didn't request this, you can ignore this email.</p>
      </div>
    `,
    text: `Reset your OpenDoor password\n\n${url}\n\nIf you didn't request this, you can ignore this email.`,
  };
}

export function welcomeEmailTemplate(name?: string | null) {
  const who = name?.trim() ? `, ${escapeHtml(name.trim())}` : "";
  const url = `${getSiteUrl()}/dashboard`;
  return {
    subject: "Welcome to OpenDoor",
    html: layout({
      eyebrow: "OpenDoor",
      title: `You're in${who}.`,
      body: `Your profile is ready. We’ll assess the index against your goals and send your first match drop in 24 hours. You can browse and save opportunities right now.`,
      ctaLabel: "Open your dashboard",
      ctaUrl: url,
      footer: "You’re receiving this because you created an OpenDoor account.",
    }),
    text: `Welcome to OpenDoor${name?.trim() ? `, ${name.trim()}` : ""}.\n\nYour profile is ready. We’ll assess the index against your goals and send your first match drop in 24 hours.\n\nOpen your dashboard: ${url}`,
  };
}

export function matchDropEmailTemplate(input: {
  count: number;
  topTitle?: string | null;
  href?: string | null;
}) {
  const url = `${getSiteUrl()}${input.href ?? "/dashboard#match-drop"}`;
  const body =
    input.count > 0
      ? `We found <strong>${input.count}</strong> top ${input.count === 1 ? "opportunity" : "opportunities"} that fit your profile.${input.topTitle ? ` Top pick: <strong>${escapeHtml(input.topTitle)}</strong>.` : ""} Open your dashboard to see the full eligibility receipts.`
      : `We checked the index against your profile. Nothing is a perfect fit yet, but new opportunities are added daily and we’ll let you know when a door opens.`;
  return {
    subject:
      input.count > 0
        ? `Your match drop: ${input.count} ${input.count === 1 ? "door is open" : "doors are open"}`
        : "Your match drop is ready",
    html: layout({
      eyebrow: "Match drop",
      title: "Your 24-hour match drop is ready",
      body,
      ctaLabel: "See your matches",
      ctaUrl: url,
      footer: "You can change notification preferences in OpenDoor settings.",
    }),
    text: `Your 24-hour match drop is ready.\n\n${input.count > 0 ? `Top matches: ${input.count}.${input.topTitle ? ` Top pick: ${input.topTitle}.` : ""}` : "No perfect fit yet — new opportunities are added daily."}\n\nSee your matches: ${url}`,
  };
}

export function deadlineReminderEmailTemplate(input: {
  title: string;
  daysLeft: number;
  org?: string | null;
  href?: string | null;
}) {
  const url = `${getSiteUrl()}${input.href ?? "/saved"}`;
  const when =
    input.daysLeft <= 0
      ? "today"
      : `in ${input.daysLeft} day${input.daysLeft === 1 ? "" : "s"}`;
  const body = `<strong>${escapeHtml(input.title)}</strong>${input.org ? ` (${escapeHtml(input.org)})` : ""} closes ${when}. Open the opportunity to review requirements and finish your application.`;
  return {
    subject: `Deadline ${when}: ${input.title}`,
    html: layout({
      eyebrow: "Deadline reminder",
      title: `This door closes ${when}`,
      body,
      ctaLabel: "Review opportunity",
      ctaUrl: url,
      footer:
        "You’re receiving this because you saved or applied to this opportunity.",
    }),
    text: `Deadline ${when}: ${input.title}${input.org ? ` (${input.org})` : ""}.\n\nReview opportunity: ${url}`,
  };
}

export function sourceChangedEmailTemplate(input: {
  title: string;
  changeSummary: string;
  href?: string | null;
}) {
  const url = `${getSiteUrl()}${input.href ?? "/watch"}`;
  return {
    subject: `Source updated: ${input.title}`,
    html: layout({
      eyebrow: "Opportunity watch",
      title: "An opportunity you’re watching changed",
      body: `<strong>${escapeHtml(input.title)}</strong><br/><br/>${escapeHtml(input.changeSummary)}`,
      ctaLabel: "See what changed",
      ctaUrl: url,
      footer:
        "You’re receiving this because watch is enabled for this opportunity.",
    }),
    text: `Source updated: ${input.title}\n\n${input.changeSummary}\n\nSee what changed: ${url}`,
  };
}
