import type { FunctionReturnType } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { stripControlCharacters } from "@/lib/text";

/**
 * Pure context renderer for the Research Copilot system prompt.
 *
 * Kept free of server-only imports so `lib/ai/prompts.ts` stays client-safe.
 */

export type ResearchChatContext = NonNullable<
  FunctionReturnType<typeof api.research.getChatContext>
>;

export const MAX_CONTEXT_CHARS = 6_000;

function clean(value: string | undefined | null, max = 240): string {
  if (!value) return "";
  const flattened = stripControlCharacters(value)
    .replace(/\s+/g, " ")
    .trim()
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
  if (flattened.length <= max) return flattened;
  return `${flattened.slice(0, Math.max(0, max - 1)).trimEnd()}…`;
}

function cleanList(
  values: ReadonlyArray<string>,
  options: { maxItems?: number; maxLength?: number } = {},
): string {
  const maxItems = options.maxItems ?? 12;
  const maxLength = options.maxLength ?? 80;
  return values
    .map((value) => clean(value, maxLength))
    .filter(Boolean)
    .slice(0, maxItems)
    .join(", ");
}

function formatDate(ms: number | undefined): string {
  if (ms === undefined || !Number.isFinite(ms)) return "";
  return new Date(ms).toISOString().slice(0, 10);
}

function formatDeadline(
  deadlineType: string,
  deadlineAt: number | undefined,
): string {
  const iso = formatDate(deadlineAt);
  if (deadlineType === "fixed" && iso) return `closes ${iso}`;
  return deadlineType;
}

/**
 * Render the compact profile/assessment/saved/application context into a
 * plain-text block. Long values are truncated and markup delimiters escaped
 * so profile text can never close the `<profile_context>` boundary.
 */
export function renderCopilotContext(
  context: ResearchChatContext | null | undefined,
): string {
  if (!context) return "No profile context available.";

  const lines: string[] = [];
  const profile = context.profile;
  if (profile) {
    lines.push("Profile:");
    lines.push(`- Name: ${clean(profile.displayName, 120) || "Not provided"}`);
    if (profile.headline) {
      lines.push(`- Headline: ${clean(profile.headline, 160)}`);
    }
    lines.push(
      `- Country of residence: ${clean(profile.countryOfResidence, 80) || "Not provided"}; Nationality: ${clean(profile.nationality, 80) || "Not provided"}`,
    );
    if (profile.dateOfBirth) {
      lines.push(`- Date of birth: ${clean(profile.dateOfBirth, 20)}`);
    }
    lines.push(
      `- Education: ${clean(profile.educationLevel, 60)} in ${clean(profile.fieldOfStudy, 120)}` +
        (profile.institution ? ` at ${clean(profile.institution, 120)}` : "") +
        (profile.graduationYear !== undefined
          ? ` (graduating ${profile.graduationYear})`
          : ""),
    );
    if (profile.experienceYears !== undefined) {
      lines.push(`- Experience: ${profile.experienceYears} year(s)`);
    }
    const skills = cleanList(profile.skills, { maxItems: 15, maxLength: 60 });
    if (skills) lines.push(`- Skills: ${skills}`);
    const interests = cleanList(profile.interests, {
      maxItems: 12,
      maxLength: 60,
    });
    if (interests) lines.push(`- Interests: ${interests}`);
    if (profile.careerGoals) {
      lines.push(`- Career goals: ${clean(profile.careerGoals, 320)}`);
    }
    const entrepreneurship = cleanList(profile.entrepreneurshipInterests, {
      maxItems: 8,
      maxLength: 60,
    });
    if (entrepreneurship) {
      lines.push(`- Entrepreneurship interests: ${entrepreneurship}`);
    }
    const preferredCategories = cleanList(profile.preferredCategories, {
      maxItems: 8,
      maxLength: 40,
    });
    const preferredFunding = cleanList(profile.preferredFunding, {
      maxItems: 8,
      maxLength: 40,
    });
    const preferredLocations = cleanList(profile.preferredLocations, {
      maxItems: 8,
      maxLength: 40,
    });
    const preferredWorkModes = cleanList(profile.preferredWorkModes, {
      maxItems: 6,
      maxLength: 40,
    });
    const preferences = [
      preferredCategories ? `categories: ${preferredCategories}` : "",
      preferredFunding ? `funding: ${preferredFunding}` : "",
      preferredLocations ? `locations: ${preferredLocations}` : "",
      preferredWorkModes ? `work modes: ${preferredWorkModes}` : "",
    ].filter(Boolean);
    if (preferences.length > 0) {
      lines.push(`- Preferences: ${preferences.join("; ")}`);
    }
  } else {
    lines.push("Profile: not available.");
  }

  if (context.assessments.length > 0) {
    lines.push("");
    lines.push("Top eligibility assessments (deterministic engine):");
    for (const assessment of context.assessments.slice(0, 5)) {
      lines.push(
        `- ${clean(assessment.title, 120)} (${clean(assessment.organization, 80)}) — status: ${assessment.status}; relevance: ${assessment.relevanceScore}/100; slug: ${assessment.slug}`,
      );
      if (assessment.relevanceReasons.length > 0) {
        lines.push(
          `  reasons: ${cleanList(assessment.relevanceReasons, { maxItems: 4, maxLength: 140 })}`,
        );
      }
      if (assessment.missingInfo.length > 0) {
        lines.push(
          `  missing info: ${cleanList(assessment.missingInfo, { maxItems: 6, maxLength: 120 })}`,
        );
      }
    }
  }

  if (context.saved.length > 0) {
    lines.push("");
    lines.push("Recent saved opportunities:");
    for (const item of context.saved.slice(0, 10)) {
      const deadline = formatDeadline(item.deadlineType, item.deadlineAt);
      lines.push(
        `- ${clean(item.title, 120)} (${clean(item.organization, 80)}) — ${deadline || "deadline unknown"}; slug: ${item.slug}`,
      );
    }
  }

  if (context.applications.length > 0) {
    lines.push("");
    lines.push("Active applications:");
    for (const application of context.applications.slice(0, 10)) {
      lines.push(
        `- ${clean(application.title, 120)} — stage: ${clean(application.stage, 40)}; slug: ${application.slug}`,
      );
    }
  }

  const rendered = lines.join("\n").trim();
  if (rendered.length <= MAX_CONTEXT_CHARS) return rendered;
  return `${rendered.slice(0, MAX_CONTEXT_CHARS - 1).trimEnd()}…`;
}
