"use client";

import { useMutation } from "convex/react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { TagPicker } from "@/components/profile/tag-picker";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import {
  CATEGORY_SUGGESTIONS,
  ENTREPRENEURSHIP_SUGGESTIONS,
  FUNDING_SUGGESTIONS,
  INTEREST_SUGGESTIONS,
  LOCATION_SUGGESTIONS,
  SKILL_SUGGESTIONS,
  WORK_MODE_SUGGESTIONS,
} from "@/lib/contracts/options";
import { type ProfileDraft, profileDraftSchema } from "@/lib/contracts/profile";
import { calculateProfileCompleteness } from "@/lib/profile/completeness";

type ProfileDoc =
  | (ProfileDraft & {
      _id?: string;
      onboardingCompletedAt?: number;
      firstMatchDropAt?: number;
    })
  | null;

const EMPTY: ProfileDraft = {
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
};

export function ProfileEditor({
  initialProfile,
}: {
  initialProfile: ProfileDoc;
}) {
  const upsert = useMutation(api.profiles.upsert);
  const [draft, setDraft] = useState<ProfileDraft>(() => ({
    ...EMPTY,
    ...(initialProfile ?? {}),
    headline: initialProfile?.headline ?? "",
    dateOfBirth: initialProfile?.dateOfBirth ?? "",
    institution: initialProfile?.institution ?? "",
  }));
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pct = useMemo(() => calculateProfileCompleteness(draft), [draft]);

  function update<K extends keyof ProfileDraft>(
    key: K,
    value: ProfileDraft[K],
  ) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  async function save() {
    setError(null);
    const parsed = profileDraftSchema.safeParse(draft);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Please fix the profile.");
      return;
    }
    setPending(true);
    try {
      await upsert({
        ...parsed.data,
        headline: parsed.data.headline || undefined,
        dateOfBirth: parsed.data.dateOfBirth || undefined,
        institution: parsed.data.institution || undefined,
      });
      toast.success("Profile saved.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save profile.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
      <Card className="border-border/80 h-fit">
        <CardHeader>
          <CardTitle className="font-display text-2xl">Completeness</CardTitle>
          <CardDescription>
            More complete profiles get better eligibility explanations.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <Progress value={pct} />
          <p className="text-sm text-muted-foreground">{pct}% complete</p>
          {initialProfile?.onboardingCompletedAt ? (
            <p className="text-xs text-muted-foreground">
              Onboarding completed{" "}
              {new Date(
                initialProfile.onboardingCompletedAt,
              ).toLocaleDateString()}
              .
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Onboarding not completed yet.
            </p>
          )}
        </CardContent>
      </Card>

      <Card className="border-border/80">
        <CardHeader>
          <CardTitle className="font-display text-2xl">
            Profile details
          </CardTitle>
          <CardDescription>
            Used for deterministic eligibility checks and relevance ranking.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="displayName">
              <Input
                id="displayName"
                value={draft.displayName}
                onChange={(e) => update("displayName", e.target.value)}
              />
            </Field>
            <Field label="Headline" htmlFor="headline">
              <Input
                id="headline"
                value={draft.headline ?? ""}
                onChange={(e) => update("headline", e.target.value)}
                placeholder="e.g. CS student building climate tools"
              />
            </Field>
            <Field label="Country of residence" htmlFor="countryOfResidence">
              <Input
                id="countryOfResidence"
                value={draft.countryOfResidence}
                onChange={(e) => update("countryOfResidence", e.target.value)}
              />
            </Field>
            <Field label="Nationality" htmlFor="nationality">
              <Input
                id="nationality"
                value={draft.nationality}
                onChange={(e) => update("nationality", e.target.value)}
              />
            </Field>
            <Field label="Date of birth" htmlFor="dateOfBirth">
              <Input
                id="dateOfBirth"
                type="date"
                value={draft.dateOfBirth ?? ""}
                onChange={(e) => update("dateOfBirth", e.target.value)}
              />
            </Field>
            <Field label="Education level" htmlFor="educationLevel">
              <select
                id="educationLevel"
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-xs"
                value={draft.educationLevel}
                onChange={(e) =>
                  update(
                    "educationLevel",
                    e.target.value as ProfileDraft["educationLevel"],
                  )
                }
              >
                <option value="secondary">Secondary</option>
                <option value="undergraduate">Undergraduate</option>
                <option value="postgraduate">Postgraduate</option>
                <option value="graduate">Graduate</option>
                <option value="other">Other</option>
              </select>
            </Field>
            <Field label="Field of study" htmlFor="fieldOfStudy">
              <Input
                id="fieldOfStudy"
                value={draft.fieldOfStudy}
                onChange={(e) => update("fieldOfStudy", e.target.value)}
              />
            </Field>
            <Field label="Institution" htmlFor="institution">
              <Input
                id="institution"
                value={draft.institution ?? ""}
                onChange={(e) => update("institution", e.target.value)}
              />
            </Field>
            <Field label="Graduation year" htmlFor="graduationYear">
              <Input
                id="graduationYear"
                type="number"
                value={draft.graduationYear ?? ""}
                onChange={(e) =>
                  update(
                    "graduationYear",
                    e.target.value ? Number(e.target.value) : undefined,
                  )
                }
              />
            </Field>
            <Field label="Experience years" htmlFor="experienceYears">
              <Input
                id="experienceYears"
                type="number"
                min={0}
                value={draft.experienceYears ?? ""}
                onChange={(e) =>
                  update(
                    "experienceYears",
                    e.target.value ? Number(e.target.value) : undefined,
                  )
                }
              />
            </Field>
          </div>
          <Field label="Career goals" htmlFor="careerGoals">
            <Textarea
              id="careerGoals"
              value={draft.careerGoals}
              onChange={(e) => update("careerGoals", e.target.value)}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <TagPicker
              id="skills"
              label="Skills"
              values={draft.skills}
              onChange={(next) => update("skills", next)}
              suggestions={SKILL_SUGGESTIONS}
            />
            <TagPicker
              id="interests"
              label="Interests"
              values={draft.interests}
              onChange={(next) => update("interests", next)}
              suggestions={INTEREST_SUGGESTIONS}
            />
            <TagPicker
              id="preferredCategories"
              label="Preferred categories"
              values={draft.preferredCategories}
              onChange={(next) => update("preferredCategories", next)}
              suggestions={CATEGORY_SUGGESTIONS}
            />
            <TagPicker
              id="preferredFunding"
              label="Preferred funding"
              values={draft.preferredFunding}
              onChange={(next) => update("preferredFunding", next)}
              suggestions={FUNDING_SUGGESTIONS}
            />
            <TagPicker
              id="preferredLocations"
              label="Preferred locations"
              values={draft.preferredLocations}
              onChange={(next) => update("preferredLocations", next)}
              suggestions={LOCATION_SUGGESTIONS}
            />
            <TagPicker
              id="preferredWorkModes"
              label="Preferred work modes"
              values={draft.preferredWorkModes}
              onChange={(next) => update("preferredWorkModes", next)}
              suggestions={WORK_MODE_SUGGESTIONS}
            />
          </div>
          <TagPicker
            id="entrepreneurshipInterests"
            label="Entrepreneurship interests"
            values={draft.entrepreneurshipInterests}
            onChange={(next) => update("entrepreneurshipInterests", next)}
            suggestions={ENTREPRENEURSHIP_SUGGESTIONS}
          />

          {error ? (
            <p className="border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex justify-end border-t border-border/70 pt-4">
            <Button onClick={save} disabled={pending}>
              {pending ? "Saving..." : "Save profile"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
    </div>
  );
}
