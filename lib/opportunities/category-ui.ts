import {
  Award,
  Briefcase,
  CalendarDays,
  Code2,
  GraduationCap,
  Landmark,
  type LucideIcon,
  Rocket,
  Sparkles,
  Trophy,
} from "lucide-react";

export type CategoryValue =
  | "scholarship"
  | "fellowship"
  | "grant"
  | "internship"
  | "hackathon"
  | "accelerator"
  | "competition"
  | "conference"
  | "job"
  | "other";

interface CategoryMeta {
  label: string;
  icon: LucideIcon;
  /** Full literal class string so Tailwind JIT keeps it. */
  chip: string;
  /** Soft tile used by filter grids. */
  tileActive: string;
}

export const CATEGORY_META: Record<CategoryValue, CategoryMeta> = {
  scholarship: {
    label: "Scholarship",
    icon: GraduationCap,
    chip: "bg-[#e7ecfb] text-[#2f46a8] dark:bg-[#232c4d] dark:text-[#aab9f5]",
    tileActive:
      "border-[#2f46a8]/50 bg-[#e7ecfb] text-[#23347f] dark:border-[#aab9f5]/40 dark:bg-[#232c4d] dark:text-[#c6d1fb]",
  },
  fellowship: {
    label: "Fellowship",
    icon: Award,
    chip: "bg-[#f1e9fb] text-[#6b32a8] dark:bg-[#33244d] dark:text-[#cdaef7]",
    tileActive:
      "border-[#6b32a8]/50 bg-[#f1e9fb] text-[#522486] dark:border-[#cdaef7]/40 dark:bg-[#33244d] dark:text-[#ddc6fa]",
  },
  grant: {
    label: "Grant",
    icon: Landmark,
    chip: "bg-[#e6f3ea] text-[#256b41] dark:bg-[#1f3a2b] dark:text-[#93d8ae]",
    tileActive:
      "border-[#256b41]/50 bg-[#e6f3ea] text-[#1c5233] dark:border-[#93d8ae]/40 dark:bg-[#1f3a2b] dark:text-[#b6e6c8]",
  },
  internship: {
    label: "Internship",
    icon: Briefcase,
    chip: "bg-[#e2f4f6] text-[#0c6b78] dark:bg-[#16383d] dark:text-[#8fe0ea]",
    tileActive:
      "border-[#0c6b78]/50 bg-[#e2f4f6] text-[#09515c] dark:border-[#8fe0ea]/40 dark:bg-[#16383d] dark:text-[#b3edf4]",
  },
  hackathon: {
    label: "Hackathon",
    icon: Code2,
    chip: "bg-[#fde7f0] text-[#b02a63] dark:bg-[#452033] dark:text-[#f5a8c8]",
    tileActive:
      "border-[#b02a63]/50 bg-[#fde7f0] text-[#8c1f4e] dark:border-[#f5a8c8]/40 dark:bg-[#452033] dark:text-[#f8c4d9]",
  },
  accelerator: {
    label: "Accelerator",
    icon: Rocket,
    chip: "bg-[#fdebdc] text-[#b34a12] dark:bg-[#452a18] dark:text-[#f6b98a]",
    tileActive:
      "border-[#b34a12]/50 bg-[#fdebdc] text-[#8f3a0d] dark:border-[#f6b98a]/40 dark:bg-[#452a18] dark:text-[#f9cfae]",
  },
  competition: {
    label: "Competition",
    icon: Trophy,
    chip: "bg-[#fbf0d6] text-[#8a5a00] dark:bg-[#3d3117] dark:text-[#e8c877]",
    tileActive:
      "border-[#8a5a00]/50 bg-[#fbf0d6] text-[#6e4800] dark:border-[#e8c877]/40 dark:bg-[#3d3117] dark:text-[#f0d89a]",
  },
  conference: {
    label: "Conference",
    icon: CalendarDays,
    chip: "bg-[#e4effb] text-[#1c5fa8] dark:bg-[#1c3350] dark:text-[#9cc8f5]",
    tileActive:
      "border-[#1c5fa8]/50 bg-[#e4effb] text-[#164a85] dark:border-[#9cc8f5]/40 dark:bg-[#1c3350] dark:text-[#c2ddfa]",
  },
  job: {
    label: "Job",
    icon: Briefcase,
    chip: "bg-[#e9ecef] text-[#414952] dark:bg-[#2a3036] dark:text-[#c2cad2]",
    tileActive:
      "border-[#414952]/40 bg-[#e9ecef] text-[#2f363d] dark:border-[#c2cad2]/30 dark:bg-[#2a3036] dark:text-[#d7dde3]",
  },
  other: {
    label: "Other",
    icon: Sparkles,
    chip: "bg-muted text-muted-foreground",
    tileActive: "border-primary/40 bg-accent text-accent-foreground",
  },
};

export const CATEGORY_VALUES = Object.keys(CATEGORY_META) as CategoryValue[];

export function categoryMeta(value?: string | null): CategoryMeta {
  return (
    CATEGORY_META[(value ?? "other") as CategoryValue] ?? CATEGORY_META.other
  );
}

export function categoryLabel(value?: string | null): string {
  return categoryMeta(value).label;
}

const FUNDING_LABELS: Record<string, string> = {
  fully_funded: "Fully funded",
  partially_funded: "Partially funded",
  paid: "Paid",
  unpaid: "Unpaid",
  unknown: "Funding unknown",
};

export function fundingLabel(value?: string | null): string {
  return FUNDING_LABELS[value ?? "unknown"] ?? "Funding unknown";
}

const LOCATION_LABELS: Record<string, string> = {
  cameroon: "Cameroon",
  africa: "Africa",
  worldwide: "Worldwide",
  other: "Other locations",
};

export function locationScopeLabel(value?: string | null): string {
  return LOCATION_LABELS[value ?? "other"] ?? "Other locations";
}

const EDUCATION_LABELS: Record<string, string> = {
  secondary: "Secondary / High school",
  undergraduate: "Undergraduate",
  postgraduate: "Postgraduate",
  graduate: "Graduate / Masters+",
  other: "Other / Not specified",
};

export function educationLabel(value?: string | null): string {
  return EDUCATION_LABELS[value ?? ""] ?? value ?? "Not specified";
}

export function workModeLabel(value?: string | null): string {
  if (!value) return "Not specified";
  const normalized = value.toLowerCase().replace(/[\s-]+/g, "_");
  if (normalized.includes("remote")) return "Remote";
  if (normalized.includes("hybrid")) return "Hybrid";
  if (
    normalized.includes("onsite") ||
    normalized.includes("on_site") ||
    normalized.includes("in_person")
  ) {
    return "On-site";
  }
  return value;
}

/** Location line for cards: scope + concrete countries/modes. */
export function locationLine(opp: {
  locationScope?: string | null;
  countries?: string[] | null;
  workModes?: string[] | null;
}): string {
  const parts: string[] = [];
  const countries = (opp.countries ?? []).filter(Boolean);
  if (countries.length > 0) {
    parts.push(
      countries.slice(0, 2).join(", ") +
        (countries.length > 2 ? ` +${countries.length - 2}` : ""),
    );
  } else if (opp.locationScope) {
    parts.push(locationScopeLabel(opp.locationScope));
  }
  const modes = (opp.workModes ?? []).map(workModeLabel);
  if (modes.length > 0) parts.push(modes.slice(0, 2).join(" · "));
  return parts.join("  ·  ");
}
