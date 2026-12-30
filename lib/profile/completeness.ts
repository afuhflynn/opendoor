import type { ProfileDraft } from "@/lib/contracts/profile";

export function calculateProfileCompleteness(d: Partial<ProfileDraft>) {
  const checks = [
    (d.displayName ?? "").trim().length >= 2,
    (d.countryOfResidence ?? "").trim().length >= 2,
    (d.nationality ?? "").trim().length >= 2,
    (d.fieldOfStudy ?? "").trim().length >= 2,
    (d.careerGoals ?? "").trim().length >= 10,
    (d.skills?.length ?? 0) > 0,
    (d.interests?.length ?? 0) > 0,
    (d.preferredCategories?.length ?? 0) > 0,
    (d.preferredFunding?.length ?? 0) > 0,
    (d.preferredLocations?.length ?? 0) > 0,
  ];
  const done = checks.filter(Boolean).length;
  return Math.round((done / checks.length) * 100);
}
