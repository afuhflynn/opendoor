import type { ProfileDraft } from "@/lib/contracts/profile";

export type Depth = "quick" | "full";

export interface ExperienceEntry {
  id: string;
  kind:
    | "work"
    | "internship"
    | "fellowship"
    | "competition"
    | "education"
    | "volunteer";
  title: string;
  organization: string;
  location?: string;
  startDate?: string;
  endDate?: string;
  current?: boolean;
  description?: string;
  achievements: string[];
}

export interface SocialLink {
  platform: string;
  url: string;
}

export interface OnboardingExtras {
  legalFirstName?: string;
  legalLastName?: string;
  gender?: string;
  pronouns?: string;
  cityOrRegion?: string;
  additionalCitizenships?: string[];
  eligibleCountries?: string[];
  willingToRelocate?: boolean;
  relocationRegions?: string[];
  internationalTravel?: boolean;
  passportCountry?: string;
  highestQualification?: string;
  employmentStatus?: string;
  opportunityTiming?: string;
  goals?: {
    fourYear?: string;
    academic?: string;
    career?: string;
    entrepreneurship?: string;
    skillsToDevelop?: string[];
    exposure?: string;
    financial?: string;
    impact?: string;
  };
  support?: { challenges?: string[]; supportNeeded?: string[]; other?: string };
  socialLinks?: SocialLink[];
  referralSource?: string;
  referralDetail?: string;
  preferences?: {
    emailEnabled?: boolean;
    inAppEnabled?: boolean;
    opportunityAlerts?: boolean;
    weeklyDigestEnabled?: boolean;
    digestFrequency?: string;
    deadlineLeadDays?: number[];
    quietHoursStart?: string;
    quietHoursEnd?: string;
    timezone?: string;
  };
  experiences?: ExperienceEntry[];
  aiSummary?: string;
}

export type OnboardingState = ProfileDraft & { extras: OnboardingExtras };

export type ScreenId =
  | "welcome"
  | "identity"
  | "location"
  | "education"
  | "interests"
  | "goals"
  | "challenges"
  | "profiles"
  | "referral"
  | "preferences"
  | "review"
  | "handoff";

export interface ScreenDef {
  id: ScreenId;
  index: number;
  title: string;
  eyebrow: string;
  description: string;
  /** Screens skipped on the Quick path. */
  fullOnly?: boolean;
  optional?: boolean;
}

export const SCREENS: ScreenDef[] = [
  {
    id: "welcome",
    index: 0,
    title: "Let’s open the right doors.",
    eyebrow: "Welcome",
    description:
      "Tell us about yourself, your ambitions and the opportunities you’re looking for.",
  },
  {
    id: "identity",
    index: 1,
    title: "What should we call you?",
    eyebrow: "01 · Identity",
    description:
      "Your preferred name is used throughout OpenDoor. Legal details stay private.",
  },
  {
    id: "location",
    index: 2,
    title: "Where are you based?",
    eyebrow: "02 · Location & background",
    description: "This powers geographical eligibility matching.",
  },
  {
    id: "education",
    index: 3,
    title: "Your education & experience",
    eyebrow: "03 · Background",
    description: "Current level, field, and what you’ve done so far.",
  },
  {
    id: "interests",
    index: 4,
    title: "What opportunities interest you?",
    eyebrow: "04 · Interests",
    description:
      "Pick categories, funding, locations and how you like to work.",
  },
  {
    id: "goals",
    index: 5,
    title: "Where do you want to be in four years?",
    eyebrow: "05 · Goals & ambitions",
    description:
      "A little context helps the engine explain why something fits.",
  },
  {
    id: "challenges",
    index: 6,
    title: "What’s currently in your way?",
    eyebrow: "06 · Challenges & support",
    description: "Optional. It helps us surface the right kind of support.",
    fullOnly: true,
    optional: true,
  },
  {
    id: "profiles",
    index: 7,
    title: "Professional profiles & documents",
    eyebrow: "07 · Profiles & documents",
    description:
      "Optional. Add links or upload a CV — we’ll extract suggestions for you to confirm.",
    fullOnly: true,
    optional: true,
  },
  {
    id: "referral",
    index: 8,
    title: "How did you hear about OpenDoor?",
    eyebrow: "08 · Referral",
    description: "One quick question.",
    fullOnly: true,
    optional: true,
  },
  {
    id: "preferences",
    index: 9,
    title: "How should we keep in touch?",
    eyebrow: "09 · Communication",
    description:
      "Choose channels, reminders and digest frequency. You can change this later.",
    fullOnly: true,
    optional: true,
  },
  {
    id: "review",
    index: 10,
    title: "Review your profile",
    eyebrow: "10 · Confirm",
    description:
      "Check what we’ll use to match you. AI suggestions need your approval.",
  },
  {
    id: "handoff",
    index: 11,
    title: "Your first match drop is scheduled",
    eyebrow: "All set",
    description: "",
  },
];

export function visibleScreens(depth: Depth): ScreenDef[] {
  return SCREENS.filter((s) => depth === "full" || !s.fullOnly);
}

export function defaultState(): OnboardingState {
  return {
    displayName: "",
    headline: "",
    countryOfResidence: "",
    nationality: "",
    dateOfBirth: "",
    educationLevel: "undergraduate",
    fieldOfStudy: "",
    graduationYear: undefined,
    institution: "",
    skills: [],
    interests: [],
    experienceYears: undefined,
    careerGoals: "",
    entrepreneurshipInterests: [],
    preferredCategories: [],
    preferredFunding: [],
    preferredLocations: [],
    preferredWorkModes: [],
    extras: {
      additionalCitizenships: [],
      eligibleCountries: [],
      willingToRelocate: false,
      internationalTravel: false,
      relocationRegions: [],
      goals: { skillsToDevelop: [] },
      support: { challenges: [], supportNeeded: [] },
      socialLinks: [],
      preferences: {
        emailEnabled: true,
        inAppEnabled: true,
        opportunityAlerts: true,
        weeklyDigestEnabled: false,
        digestFrequency: "weekly",
        deadlineLeadDays: [7, 3, 1],
        timezone:
          typeof Intl !== "undefined"
            ? Intl.DateTimeFormat().resolvedOptions().timeZone
            : "UTC",
      },
      experiences: [],
    },
  };
}

export function hydrateState(
  saved: Partial<OnboardingState> | null | undefined,
): OnboardingState {
  const base = defaultState();
  if (!saved) return base;
  return {
    ...base,
    ...saved,
    extras: { ...base.extras, ...(saved.extras ?? {}) },
    skills: saved.skills ?? base.skills,
    interests: saved.interests ?? base.interests,
    entrepreneurshipInterests: saved.entrepreneurshipInterests ?? [],
    preferredCategories: saved.preferredCategories ?? [],
    preferredFunding: saved.preferredFunding ?? [],
    preferredLocations: saved.preferredLocations ?? [],
    preferredWorkModes: saved.preferredWorkModes ?? [],
  };
}

/** Lightweight per-screen validation. Core screens gate Continue. */
export function screenError(
  id: ScreenId,
  state: OnboardingState,
): string | null {
  switch (id) {
    case "identity":
      if (state.displayName.trim().length < 2)
        return "Add the name you’d like us to use.";
      return null;
    case "location":
      if (state.countryOfResidence.trim().length < 2)
        return "Country of residence is required.";
      if (state.nationality.trim().length < 2)
        return "Nationality is required.";
      return null;
    case "education":
      if (!state.fieldOfStudy.trim()) return "Field of study is required.";
      return null;
    case "interests":
      if (state.preferredCategories.length === 0)
        return "Pick at least one category.";
      if (state.preferredFunding.length === 0)
        return "Pick at least one funding preference.";
      return null;
    case "goals":
      if (state.careerGoals.trim().length < 10)
        return "Tell us a little more about your goals (at least 10 characters).";
      return null;
    default:
      return null;
  }
}

export const GENDER_OPTIONS = [
  "Woman",
  "Man",
  "Non-binary",
  "Prefer to self-describe",
  "Prefer not to say",
];
export const PRONOUN_OPTIONS = [
  "she/her",
  "he/him",
  "they/them",
  "Prefer not to say",
];
export const QUALIFICATION_OPTIONS = [
  "High school",
  "Diploma / Certificate",
  "Bachelor’s",
  "Master’s",
  "PhD / Doctorate",
  "Professional qualification",
  "Other",
];
export const EMPLOYMENT_OPTIONS = [
  "Student",
  "Employed full-time",
  "Employed part-time",
  "Self-employed / Founder",
  "Unemployed",
  "Intern / Fellow",
  "Researcher",
];
export const TIMING_OPTIONS = [
  "Immediately",
  "Within 1 month",
  "1–3 months",
  "3–6 months",
  "Just exploring",
];
export const CHALLENGE_OPTIONS = [
  "Financial limitations",
  "Lack of information",
  "Lack of experience",
  "Limited internet access",
  "Lack of mentorship",
  "Difficulty preparing applications",
  "Limited professional networks",
  "Uncertainty about career direction",
  "Language / documentation barriers",
  "Family or care responsibilities",
];
export const SUPPORT_OPTIONS = [
  "Curated opportunities",
  "Eligibility clarity",
  "Application checklists",
  "Deadline reminders",
  "Document / CV help",
  "Interview preparation",
  "Mentorship connections",
  "Funding guidance",
];
export const REFERRAL_OPTIONS = [
  "Google",
  "YouTube",
  "LinkedIn",
  "Facebook",
  "Instagram",
  "X / Twitter",
  "TikTok",
  "WhatsApp",
  "Telegram",
  "A friend",
  "University / school",
  "Community / hub",
  "AI recommendation",
  "Other",
];
export const SOCIAL_PLATFORMS = [
  "LinkedIn",
  "GitHub",
  "X / Twitter",
  "Portfolio",
  "Personal website",
  "Google Scholar",
  "Other",
];
export const LEAD_DAY_OPTIONS = [14, 7, 3, 1];

/** Deterministic contextual follow-up questions (works with no AI key). */
export function deterministicFollowUps(state: OnboardingState): {
  id: string;
  prompt: string;
  fieldTarget: string;
  inputType: "text" | "chips";
  options?: string[];
}[] {
  const questions: ReturnType<typeof deterministicFollowUps> = [];
  const e = state.extras;
  if (!e.goals?.fourYear) {
    questions.push({
      id: "four-year",
      prompt: "In one sentence, where do you want to be in four years?",
      fieldTarget: "extras.goals.fourYear",
      inputType: "text",
    });
  }
  if (state.skills.length < 3) {
    questions.push({
      id: "skills",
      prompt: "Which three skills are you strongest in or want to build?",
      fieldTarget: "skills",
      inputType: "chips",
      options: [
        "Research",
        "Writing",
        "Coding",
        "Data analysis",
        "Design",
        "Public speaking",
        "Project management",
        "Languages",
        "Leadership",
      ],
    });
  }
  if (!e.willingToRelocate && e.willingToRelocate !== false) {
    questions.push({
      id: "relocate",
      prompt:
        "Are you open to relocating within Africa or internationally for the right opportunity?",
      fieldTarget: "extras.willingToRelocate",
      inputType: "chips",
      options: [
        "Yes — anywhere",
        "Yes — within Africa",
        "No — remote only",
        "Not sure yet",
      ],
    });
  }
  if (!state.experienceYears && (e.experiences?.length ?? 0) === 0) {
    questions.push({
      id: "experience",
      prompt:
        "Have you done any internships, fellowships, competitions or projects worth adding?",
      fieldTarget: "extras.experiences",
      inputType: "text",
    });
  }
  return questions.slice(0, 3);
}

/** Deterministic profile synthesis for the AI Review screen (fallback). */
export function deterministicSummary(state: OnboardingState): string {
  const name = state.displayName.split(" ")[0] || "You";
  const parts: string[] = [];
  parts.push(
    `${name} is a ${state.educationLevel} ${state.fieldOfStudy || "student"} based in ${state.countryOfResidence || "—"}${state.nationality ? ` (${state.nationality} nationality)` : ""}.`,
  );
  if (state.skills.length)
    parts.push(`Core skills include ${state.skills.slice(0, 5).join(", ")}.`);
  if (state.interests.length)
    parts.push(`Focus areas: ${state.interests.slice(0, 5).join(", ")}.`);
  if (state.preferredCategories.length)
    parts.push(
      `Looking for ${state.preferredCategories.join(", ").toLowerCase()}.`,
    );
  if (state.preferredFunding.length)
    parts.push(
      `Funding preference: ${state.preferredFunding.join(", ").toLowerCase()}.`,
    );
  if (state.careerGoals) parts.push(`Goal: ${state.careerGoals}`);
  if (state.extras.support?.challenges?.length)
    parts.push(
      `Current challenges: ${state.extras.support.challenges.slice(0, 3).join(", ").toLowerCase()}.`,
    );
  return parts.join(" ");
}
