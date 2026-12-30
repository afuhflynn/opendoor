"use client";

import { useMutation, useQuery } from "convex/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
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
import {
  onboardingStepSchemas,
  type ProfileDraft,
  profileDraftSchema,
} from "@/lib/contracts/profile";

type StepId = "identity" | "education" | "skills" | "goals" | "review";

const STEPS: { id: StepId; title: string; description: string }[] = [
  {
    id: "identity",
    title: "Identity",
    description: "Where you are and who you are.",
  },
  {
    id: "education",
    title: "Education",
    description: "Your academic background.",
  },
  {
    id: "skills",
    title: "Skills & interests",
    description: "What you know and care about.",
  },
  {
    id: "goals",
    title: "Goals & preferences",
    description: "What you want to find.",
  },
  {
    id: "review",
    title: "Review",
    description: "Confirm and schedule your match drop.",
  },
];

const DEFAULTS: ProfileDraft = {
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

function joinCsv(value: string[]) {
  return value.join(", ");
}

function hydrateDraft(saved: Partial<ProfileDraft>): ProfileDraft {
  return {
    ...DEFAULTS,
    ...saved,
    headline: saved.headline ?? "",
    dateOfBirth: saved.dateOfBirth ?? "",
    institution: saved.institution ?? "",
    skills: saved.skills ?? [],
    interests: saved.interests ?? [],
    entrepreneurshipInterests: saved.entrepreneurshipInterests ?? [],
    preferredCategories: saved.preferredCategories ?? [],
    preferredFunding: saved.preferredFunding ?? [],
    preferredLocations: saved.preferredLocations ?? [],
    preferredWorkModes: saved.preferredWorkModes ?? [],
  };
}

function toDraftPayload(draft: ProfileDraft) {
  return {
    displayName: draft.displayName,
    headline: draft.headline ?? "",
    countryOfResidence: draft.countryOfResidence,
    nationality: draft.nationality,
    dateOfBirth: draft.dateOfBirth ?? "",
    educationLevel: draft.educationLevel,
    fieldOfStudy: draft.fieldOfStudy,
    ...(draft.graduationYear !== undefined
      ? { graduationYear: draft.graduationYear }
      : {}),
    institution: draft.institution ?? "",
    skills: draft.skills,
    interests: draft.interests,
    ...(draft.experienceYears !== undefined
      ? { experienceYears: draft.experienceYears }
      : {}),
    careerGoals: draft.careerGoals,
    entrepreneurshipInterests: draft.entrepreneurshipInterests,
    preferredCategories: draft.preferredCategories,
    preferredFunding: draft.preferredFunding,
    preferredLocations: draft.preferredLocations,
    preferredWorkModes: draft.preferredWorkModes,
  };
}

export function OnboardingWizard() {
  const router = useRouter();
  // completion goes through API route so we can emit Inngest follow-up server-side
  const savedDraft = useQuery(api.profiles.getMyDraft, {});
  const publishedOpportunityCount = useQuery(
    api.opportunities.countPublished,
    {},
  );
  const saveDraft = useMutation(api.profiles.saveDraft);
  const [stepIndex, setStepIndex] = useState(0);
  const [draft, setDraft] = useState<ProfileDraft>(DEFAULTS);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [handoff, setHandoff] = useState<{ firstMatchDropAt: number } | null>(
    null,
  );
  const [draftStatus, setDraftStatus] = useState<"idle" | "saving" | "saved">(
    "idle",
  );
  const hydratedRef = useRef(false);
  const dirtyRef = useRef(false);
  const payload = useMemo(() => toDraftPayload(draft), [draft]);

  const step = STEPS[stepIndex];
  const progress = ((stepIndex + 1) / STEPS.length) * 100;

  const canGoBack = stepIndex > 0 && !handoff;

  // Restore an in-progress draft once, unless the user already started typing.
  useEffect(() => {
    if (hydratedRef.current || savedDraft === undefined) return;
    hydratedRef.current = true;
    if (savedDraft && !dirtyRef.current) {
      setDraft(hydrateDraft(savedDraft));
    }
  }, [savedDraft]);

  // Debounced autosave so reloads never lose progress.
  useEffect(() => {
    if (!hydratedRef.current || !dirtyRef.current || handoff) return;
    setDraftStatus("saving");
    const timer = window.setTimeout(() => {
      saveDraft({ draft: payload })
        .then(() => setDraftStatus("saved"))
        .catch(() => setDraftStatus("idle"));
    }, 900);
    return () => window.clearTimeout(timer);
  }, [payload, handoff, saveDraft]);

  function update<K extends keyof ProfileDraft>(
    key: K,
    value: ProfileDraft[K],
  ) {
    dirtyRef.current = true;
    setDraft((d) => ({ ...d, [key]: value }));
  }

  async function persistDraft() {
    if (!hydratedRef.current) return;
    setDraftStatus("saving");
    try {
      await saveDraft({ draft: payload });
      setDraftStatus("saved");
    } catch {
      setDraftStatus("idle");
    }
  }

  function validateCurrentStep(): boolean {
    setError(null);
    if (step.id === "review") return true;
    const schema =
      onboardingStepSchemas[step.id as keyof typeof onboardingStepSchemas];
    const result = schema.safeParse(draft);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Please check this step.");
      return false;
    }
    return true;
  }

  async function next() {
    if (!validateCurrentStep()) return;
    if (step.id === "review") {
      const parsed = profileDraftSchema.safeParse(draft);
      if (!parsed.success) {
        setError(
          parsed.error.issues[0]?.message ?? "Please complete your profile.",
        );
        return;
      }
      setPending(true);
      try {
        const response = await fetch("/api/onboarding/complete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...parsed.data,
            headline: parsed.data.headline || undefined,
            dateOfBirth: parsed.data.dateOfBirth || undefined,
            institution: parsed.data.institution || undefined,
          }),
        });
        const res = (await response.json().catch(() => null)) as {
          firstMatchDropAt?: number;
          error?: string;
          message?: string;
        } | null;
        if (!response.ok || !res?.firstMatchDropAt) {
          throw new Error(res?.message ?? "Could not save profile.");
        }
        setHandoff({ firstMatchDropAt: res.firstMatchDropAt });
        toast.success("Profile saved. Your first match drop is scheduled.");
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not save profile.");
      } finally {
        setPending(false);
      }
      return;
    }
    await persistDraft();
    setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
  }

  const dropDate = useMemo(() => {
    if (!handoff) return null;
    return new Date(handoff.firstMatchDropAt);
  }, [handoff]);

  if (handoff && dropDate) {
    return (
      <Card className="border-border/80 bg-card/90">
        <CardHeader className="space-y-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-primary">
            24-hour handoff
          </p>
          <CardTitle className="font-display text-4xl tracking-tight">
            You’re in. Your first match drop lands in 24 hours.
          </CardTitle>
          <CardDescription className="max-w-2xl text-base leading-7">
            We’ll evaluate your profile against published opportunities, prepare
            eligibility receipts, and watch sources for changes.
          </CardDescription>
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
            {publishedOpportunityCount === undefined
              ? "Loading live index…"
              : `${publishedOpportunityCount} published opportunities in the index`}
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="border border-border/70 p-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                Match drop
              </p>
              <p className="mt-2 text-sm font-medium">
                {dropDate.toLocaleString()}
              </p>
            </div>
            <div className="border border-border/70 p-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                What happens next
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                We score opportunities against your profile and explain each
                verdict.
              </p>
            </div>
            <div className="border border-border/70 p-4">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                While you wait
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                Browse the index and save opportunities now.
              </p>
            </div>
          </div>
          <div className="border border-border/70 p-4">
            <p className="font-medium text-foreground">
              Notification channels (optional)
            </p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Email reminders are on by default when configured. You can add
              Telegram/WhatsApp and reminder timing in notification settings
              later.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              onClick={() => {
                router.push("/dashboard");
                router.refresh();
              }}
            >
              Go to dashboard
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                router.push("/opportunities");
              }}
            >
              Browse opportunities
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                router.push("/settings/notifications");
              }}
            >
              Notification settings
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
      <aside className="space-y-4 border border-border/80 bg-card/70 p-5">
        <div className="space-y-2">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Progress
          </p>
          <Progress value={progress} />
          <p className="text-xs text-muted-foreground">
            Step {stepIndex + 1} of {STEPS.length}
          </p>
          <p className="text-xs text-muted-foreground/80" aria-live="polite">
            {draftStatus === "saving"
              ? "Saving draft…"
              : draftStatus === "saved"
                ? "Draft saved"
                : "Progress autosaves as you go"}
          </p>
        </div>
        <ol className="space-y-3">
          {STEPS.map((s, i) => (
            <li
              key={s.id}
              className={`text-sm ${i === stepIndex ? "text-foreground" : "text-muted-foreground"}`}
            >
              <span className="mr-2 font-mono text-[11px] text-primary">
                0{i + 1}
              </span>
              {s.title}
            </li>
          ))}
        </ol>
      </aside>

      <Card className="border-border/80 bg-card/90">
        <CardHeader>
          <CardTitle className="font-display text-3xl tracking-tight">
            {step.title}
          </CardTitle>
          <CardDescription>{step.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {step.id === "identity" && (
            <>
              <Field label="Full name" htmlFor="displayName">
                <Input
                  id="displayName"
                  value={draft.displayName}
                  onChange={(e) => update("displayName", e.target.value)}
                  placeholder="Your name"
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Country of residence"
                  htmlFor="countryOfResidence"
                >
                  <Input
                    id="countryOfResidence"
                    value={draft.countryOfResidence}
                    onChange={(e) =>
                      update("countryOfResidence", e.target.value)
                    }
                    placeholder="Cameroon"
                  />
                </Field>
                <Field label="Nationality" htmlFor="nationality">
                  <Input
                    id="nationality"
                    value={draft.nationality}
                    onChange={(e) => update("nationality", e.target.value)}
                    placeholder="Cameroonian"
                  />
                </Field>
              </div>
              <Field label="Date of birth (optional)" htmlFor="dateOfBirth">
                <Input
                  id="dateOfBirth"
                  type="date"
                  value={draft.dateOfBirth}
                  onChange={(e) => update("dateOfBirth", e.target.value)}
                />
              </Field>
            </>
          )}

          {step.id === "education" && (
            <>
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
                  placeholder="Computer Science"
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Institution (optional)" htmlFor="institution">
                  <Input
                    id="institution"
                    value={draft.institution ?? ""}
                    onChange={(e) => update("institution", e.target.value)}
                    placeholder="University / school"
                  />
                </Field>
                <Field
                  label="Graduation year (optional)"
                  htmlFor="graduationYear"
                >
                  <Input
                    id="graduationYear"
                    type="number"
                    min={1950}
                    max={2100}
                    value={draft.graduationYear ?? ""}
                    onChange={(e) =>
                      update(
                        "graduationYear",
                        e.target.value ? Number(e.target.value) : undefined,
                      )
                    }
                    placeholder="2027"
                  />
                </Field>
              </div>
            </>
          )}

          {step.id === "skills" && (
            <>
              <TagPicker
                id="skills"
                label="Skills"
                values={draft.skills}
                onChange={(next) => update("skills", next)}
                suggestions={SKILL_SUGGESTIONS}
                placeholder="React, Python, research, writing"
                helper="Pick suggestions or type your own and press Enter."
              />
              <TagPicker
                id="interests"
                label="Interests"
                values={draft.interests}
                onChange={(next) => update("interests", next)}
                suggestions={INTEREST_SUGGESTIONS}
                placeholder="AI, climate, public health"
                helper="Fields and causes you want opportunities in."
              />
              <Field
                label="Years of experience (optional)"
                htmlFor="experienceYears"
              >
                <Input
                  id="experienceYears"
                  type="number"
                  min={0}
                  max={60}
                  value={draft.experienceYears ?? ""}
                  onChange={(e) =>
                    update(
                      "experienceYears",
                      e.target.value ? Number(e.target.value) : undefined,
                    )
                  }
                  placeholder="2"
                />
              </Field>
            </>
          )}

          {step.id === "goals" && (
            <>
              <Field label="Career goals" htmlFor="careerGoals">
                <Textarea
                  id="careerGoals"
                  value={draft.careerGoals}
                  onChange={(e) => update("careerGoals", e.target.value)}
                  placeholder="What kind of opportunities are you looking for, and why?"
                />
              </Field>
              <TagPicker
                id="preferredCategories"
                label="Preferred categories"
                values={draft.preferredCategories}
                onChange={(next) => update("preferredCategories", next)}
                suggestions={CATEGORY_SUGGESTIONS}
                placeholder="Fellowship, scholarship, internship"
              />
              <TagPicker
                id="preferredFunding"
                label="Preferred funding"
                values={draft.preferredFunding}
                onChange={(next) => update("preferredFunding", next)}
                suggestions={FUNDING_SUGGESTIONS}
                placeholder="Fully funded, paid"
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <TagPicker
                  id="preferredLocations"
                  label="Preferred locations"
                  values={draft.preferredLocations}
                  onChange={(next) => update("preferredLocations", next)}
                  suggestions={LOCATION_SUGGESTIONS}
                  placeholder="Cameroon, Africa, worldwide"
                />
                <TagPicker
                  id="preferredWorkModes"
                  label="Preferred work modes"
                  values={draft.preferredWorkModes}
                  onChange={(next) => update("preferredWorkModes", next)}
                  suggestions={WORK_MODE_SUGGESTIONS}
                  placeholder="Remote, hybrid, onsite"
                />
              </div>
              <TagPicker
                id="entrepreneurshipInterests"
                label="Entrepreneurship interests (optional)"
                values={draft.entrepreneurshipInterests}
                onChange={(next) => update("entrepreneurshipInterests", next)}
                suggestions={ENTREPRENEURSHIP_SUGGESTIONS}
                placeholder="Climate tech, edtech"
              />
            </>
          )}

          {step.id === "review" && (
            <div className="space-y-6 text-sm">
              <p className="text-muted-foreground">
                Review your details before completing onboarding. Use the edit
                links to jump back to any step — your progress is saved.
              </p>

              <ReviewSection title="Identity" onEdit={() => setStepIndex(0)}>
                <ReviewItem label="Name" value={draft.displayName} />
                <ReviewItem label="Nationality" value={draft.nationality} />
                <ReviewItem
                  label="Residence"
                  value={draft.countryOfResidence}
                />
                <ReviewItem
                  label="Date of birth"
                  value={draft.dateOfBirth || "Not provided"}
                />
              </ReviewSection>

              <ReviewSection title="Education" onEdit={() => setStepIndex(1)}>
                <ReviewItem
                  label="Level & field"
                  value={`${draft.educationLevel} — ${draft.fieldOfStudy}`}
                />
                <ReviewItem
                  label="Institution"
                  value={draft.institution || "Not provided"}
                />
                <ReviewItem
                  label="Graduation year"
                  value={
                    draft.graduationYear
                      ? String(draft.graduationYear)
                      : "Not provided"
                  }
                />
              </ReviewSection>

              <ReviewSection
                title="Skills & interests"
                onEdit={() => setStepIndex(2)}
              >
                <ReviewItem
                  label="Skills"
                  value={joinCsv(draft.skills) || "—"}
                />
                <ReviewItem
                  label="Interests"
                  value={joinCsv(draft.interests) || "—"}
                />
                <ReviewItem
                  label="Experience"
                  value={
                    draft.experienceYears !== undefined
                      ? `${draft.experienceYears} years`
                      : "Not provided"
                  }
                />
              </ReviewSection>

              <ReviewSection
                title="Goals & preferences"
                onEdit={() => setStepIndex(3)}
              >
                <ReviewItem
                  label="Career goals"
                  value={draft.careerGoals || "—"}
                />
                <ReviewItem
                  label="Preferred categories"
                  value={joinCsv(draft.preferredCategories) || "—"}
                />
                <ReviewItem
                  label="Preferred funding"
                  value={joinCsv(draft.preferredFunding) || "—"}
                />
                <ReviewItem
                  label="Preferred locations"
                  value={joinCsv(draft.preferredLocations) || "—"}
                />
                <ReviewItem
                  label="Preferred work modes"
                  value={joinCsv(draft.preferredWorkModes) || "—"}
                />
                <ReviewItem
                  label="Entrepreneurship interests"
                  value={joinCsv(draft.entrepreneurshipInterests) || "—"}
                />
              </ReviewSection>

              <div className="border border-border/70 p-4 text-sm leading-6">
                <p className="font-medium text-foreground">What is stored</p>
                <p className="mt-1 text-muted-foreground">
                  Your profile details, onboarding timestamps, and the
                  eligibility checks generated from them. We use this only to
                  match and explain opportunities — you can edit or delete your
                  profile later.
                </p>
              </div>

              <div className="border border-primary/20 bg-primary/5 p-4 text-sm leading-6">
                <p className="font-medium text-foreground">
                  What happens after you finish
                </p>
                <p className="mt-1 text-muted-foreground">
                  We’ll schedule your first match drop for 24 hours from now and
                  show you a handoff screen immediately.
                </p>
              </div>
            </div>
          )}

          {error ? (
            <p className="border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <div className="flex items-center justify-between gap-3 border-t border-border/70 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              disabled={!canGoBack}
            >
              Back
            </Button>
            <Button type="button" onClick={next} disabled={pending}>
              {pending
                ? "Saving..."
                : step.id === "review"
                  ? "Complete profile"
                  : "Continue"}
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

function ReviewSection({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          {title}
        </h3>
        <button
          type="button"
          onClick={onEdit}
          className="text-xs font-medium text-primary underline-offset-4 hover:underline"
        >
          Edit
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function ReviewItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-border/60 p-3">
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1 text-foreground">{value || "—"}</p>
    </div>
  );
}
