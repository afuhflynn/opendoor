import { externalHref, safeInternalHref } from "./timing";

export type EmailItem = { title: string; detail: string; href?: string };
export type RenderedEmail = { subject: string; html: string; text: string };

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function absoluteUrl(href: string | undefined) {
  const base = process.env.SITE_URL || "http://localhost:3000";
  const path = safeInternalHref(href);
  return new URL(path, base).toString();
}

type LayoutInput = {
  subject: string;
  heading: string;
  paragraphs: string[];
  url: string;
  cta: string;
  code?: string;
  items?: EmailItem[];
  footer: string;
  settingsUrl?: string;
};

export function renderEmail(input: LayoutInput): RenderedEmail {
  const url = externalHref(input.url);
  if (!url) throw new Error("Email link must be an http(s) URL.");
  const e = escapeHtml;
  const paragraphs = input.paragraphs
    .map(
      (p) =>
        '<p style="font-size:16px;line-height:1.7;margin:0 0 16px">' +
        e(p) +
        "</p>",
    )
    .join("");
  const code = input.code
    ? '<p style="font-family:Courier New,monospace;font-size:32px;letter-spacing:0.2em;margin:24px 0;padding:16px;border:1px solid #D8D2C4;text-align:center">' +
      e(input.code) +
      "</p>"
    : "";
  const items = input.items?.length
    ? '<ul style="padding:0;margin:20px 0;list-style:none">' +
      input.items
        .map((item) => {
          const href = item.href ? externalHref(item.href) : null;
          const title = href
            ? '<a href="' +
              e(href) +
              '" style="color:#1E2F44">' +
              e(item.title) +
              "</a>"
            : e(item.title);
          return (
            '<li style="border-top:1px solid #D8D2C4;padding:12px 0"><strong>' +
            title +
            '</strong><br><span style="color:#5C625D;font-size:14px;line-height:1.6">' +
            e(item.detail) +
            "</span></li>"
          );
        })
        .join("") +
      "</ul>"
    : "";
  const settings = input.settingsUrl && externalHref(input.settingsUrl);
  const html =
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
    e(input.subject) +
    '</title></head><body style="margin:0;background:#F4F0E8;color:#131715;font-family:Arial,sans-serif">' +
    '<main style="max-width:560px;margin:0 auto;padding:24px">' +
    '<div style="background:#FBF9F4;border-top:4px solid #C44B2B;padding:28px">' +
    '<p style="font-size:12px;letter-spacing:0.16em;text-transform:uppercase;color:#5C625D;margin:0 0 24px">OpenDoor</p>' +
    '<h1 style="font-family:Georgia,serif;font-size:32px;line-height:1.15;font-weight:normal;margin:0 0 20px">' +
    e(input.heading) +
    "</h1>" +
    paragraphs +
    code +
    items +
    '<p style="margin:28px 0"><a href="' +
    e(url) +
    '" style="display:inline-block;background:#B43F22;color:#FFF8F2;padding:12px 20px;text-decoration:none">' +
    e(input.cta) +
    "</a></p>" +
    '<p style="font-size:13px;line-height:1.6;color:#5C625D;overflow-wrap:anywhere;word-break:break-word">Or open this link: <a href="' +
    e(url) +
    '" style="color:#1E2F44">' +
    e(url) +
    "</a></p>" +
    '<p style="border-top:1px solid #D8D2C4;padding-top:16px;font-size:13px;line-height:1.6;color:#5C625D">' +
    e(input.footer) +
    (settings
      ? ' <a href="' +
        e(settings) +
        '" style="color:#1E2F44">Manage notification settings</a>.'
      : "") +
    "</p></div></main></body></html>";
  const text = [
    input.heading,
    ...input.paragraphs,
    ...(input.code ? [`Your verification code is ${input.code}.`] : []),
    ...(input.items ?? []).map(
      (item) =>
        "- " +
        item.title +
        ": " +
        item.detail +
        (item.href && externalHref(item.href) ? ` (${item.href})` : ""),
    ),
    `${input.cta}: ${url}`,
    input.footer,
    ...(settings ? [`Manage notification settings: ${settings}`] : []),
  ].join("\n\n");
  return {
    subject: input.subject.replace(/[\r\n]+/g, " "),
    html,
    text,
  };
}

export function verifyEmail(input: {
  url: string;
  code: string;
  expiresInMinutes?: number;
}) {
  const code = input.code.replace(/[^0-9A-Za-z]/g, "");
  return renderEmail({
    subject: `${code} is your OpenDoor verification code`,
    heading: "Verify your email",
    paragraphs: [
      "Confirm your email address to secure your account and receive match-drop updates.",
      "This code and link expire in " +
        (input.expiresInMinutes ?? 10) +
        " minutes.",
    ],
    code,
    url: input.url,
    cta: "Verify email",
    footer:
      "If you didn't create an OpenDoor account, you can ignore this email.",
  });
}

export function resetPasswordEmail(url: string) {
  return renderEmail({
    subject: "Reset your OpenDoor password",
    heading: "Reset your password",
    paragraphs: [
      "Use the link below to choose a new password for your account.",
    ],
    url,
    cta: "Reset password",
    footer: "If you didn't request this, you can ignore this email.",
  });
}

export function welcomeEmail(name?: string) {
  return renderEmail({
    subject: "Welcome to OpenDoor",
    heading: name?.trim()
      ? `Welcome, ${name.trim().split(/\s+/)[0]}.`
      : "Welcome to OpenDoor",
    paragraphs: [
      "Your email is verified. Tell us what you're looking for, and we'll find opportunities that fit.",
      "Your first match drop arrives 24 hours after you finish setting up your profile.",
    ],
    url: absoluteUrl("/dashboard"),
    cta: "Open your dashboard",
    footer: "You can choose which updates you receive at any time.",
    settingsUrl: absoluteUrl("/settings/notifications"),
  });
}

type Notice = {
  title: string;
  body: string;
  href?: string;
  items?: EmailItem[];
};

function notice(input: Notice, cta: string, fallback: string) {
  return renderEmail({
    subject: input.title,
    heading: input.title,
    paragraphs: [input.body],
    items: input.items?.map((item) => ({
      ...item,
      href: item.href ? absoluteUrl(item.href) : undefined,
    })),
    url: absoluteUrl(input.href ?? fallback),
    cta,
    footer:
      "You receive this because of your OpenDoor notification preferences.",
    settingsUrl: absoluteUrl("/settings/notifications"),
  });
}

export const deadlineReminderEmail = (input: Notice) =>
  notice(input, "View deadline", "/watch");
export const matchDropEmail = (input: Notice) =>
  notice(input, "See your matches", "/dashboard#match-drop");
export const sourceChangedEmail = (input: Notice) =>
  notice(input, "See what changed", "/watch");
export const generalNotificationEmail = (input: Notice) =>
  notice(input, "Open OpenDoor", "/dashboard");
