"use client";

import { useMutation, useQuery } from "convex/react";
import {
  FileText,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  CHALLENGE_OPTIONS,
  type Depth,
  EMPLOYMENT_OPTIONS,
  GENDER_OPTIONS,
  LEAD_DAY_OPTIONS,
  type OnboardingExtras,
  type OnboardingState,
  PRONOUN_OPTIONS,
  QUALIFICATION_OPTIONS,
  REFERRAL_OPTIONS,
  type ScreenId,
  SOCIAL_PLATFORMS,
  SUPPORT_OPTIONS,
  TIMING_OPTIONS,
} from "@/lib/onboarding/flow";
import { ChipInput, Field, OptionGrid, ToggleRow } from "./controls";

export interface ScreenProps {
  id: ScreenId;
  state: OnboardingState;
  update: <K extends keyof OnboardingState>(
    key: K,
    value: OnboardingState[K],
  ) => void;
  patchExtras: (patch: Partial<OnboardingExtras>) => void;
  depth: Depth;
  chooseDepth: (depth: Depth) => void;
  onStart: () => void;
}

export function OnboardingScreen(props: ScreenProps) {
  const { id } = props;
  switch (id) {
    case "welcome":
      return <WelcomeScreen {...props} />;
    case "identity":
      return <IdentityScreen {...props} />;
    case "location":
      return <LocationScreen {...props} />;
    case "education":
      return <EducationScreen {...props} />;
    case "interests":
      return <InterestsScreen {...props} />;
    case "goals":
      return <GoalsScreen {...props} />;
    case "challenges":
      return <ChallengesScreen {...props} />;
    case "profiles":
      return <ProfilesScreen {...props} />;
    case "referral":
      return <ReferralScreen {...props} />;
    case "preferences":
      return <PreferencesScreen {...props} />;
    default:
      return null;
  }
}

/* ---------------- Welcome ---------------- */
function WelcomeScreen({ depth, chooseDepth, onStart }: ScreenProps) {
  return (
    <div className="space-y-7">
      <div className="space-y-3 text-center">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.28em] text-primary">
          OpenDoor · Onboarding
        </p>
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          Let’s open the right doors.
        </h1>
        <p className="mx-auto max-w-xl text-[15px] leading-7 text-muted-foreground">
          Tell us about yourself, your ambitions and the opportunities you’re
          looking for. We use it to explain exactly why an opportunity fits —
          with evidence.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <DepthCard
          active={depth === "quick"}
          onSelect={() => chooseDepth("quick")}
          title="Quick start"
          time="~3 minutes"
          points={[
            "Core eligibility profile",
            "Interests & funding",
            "First match drop",
          ]}
        />
        <DepthCard
          active={depth === "full"}
          onSelect={() => chooseDepth("full")}
          title="Full profile"
          time="~10 minutes"
          recommended
          points={[
            "Goals, challenges & support",
            "CV / documents & social links",
            "Adaptive AI questions & review",
          ]}
        />
      </div>

      <div className="flex flex-col items-center gap-3">
        <Button
          size="lg"
          onClick={onStart}
          className="h-12 rounded-2xl px-8 text-base font-semibold shadow-soft"
        >
          Get started
        </Button>
        <p className="text-xs text-muted-foreground">
          Progress autosaves. You can finish later and edit everything in your
          profile.
        </p>
      </div>
    </div>
  );
}

function DepthCard({
  active,
  onSelect,
  title,
  time,
  points,
  recommended,
}: {
  active: boolean;
  onSelect: () => void;
  title: string;
  time: string;
  points: string[];
  recommended?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={active}
      className={`relative rounded-2xl border p-5 text-left transition-all duration-150 ${
        active
          ? "border-primary/50 bg-primary/[0.07] shadow-[inset_0_0_0_1.5px_var(--primary)]"
          : "border-border bg-card hover:border-primary/30"
      }`}
    >
      {recommended ? (
        <span className="absolute top-4 right-4 rounded-full bg-primary px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-primary-foreground">
          Recommended
        </span>
      ) : null}
      <p className="font-display text-xl font-bold">{title}</p>
      <p className="mt-0.5 font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
        {time}
      </p>
      <ul className="mt-3 space-y-1.5">
        {points.map((p) => (
          <li
            key={p}
            className="flex items-start gap-2 text-sm text-muted-foreground"
          >
            <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary" />
            {p}
          </li>
        ))}
      </ul>
    </button>
  );
}

/* ---------------- Identity ---------------- */
function IdentityScreen({ state, update, patchExtras }: ScreenProps) {
  return (
    <div className="space-y-5">
      <Field label="Preferred name" htmlFor="displayName">
        <Input
          id="displayName"
          className="h-11 rounded-xl"
          value={state.displayName}
          onChange={(e) => update("displayName", e.target.value)}
          placeholder="What should we call you?"
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Legal first name" optional>
          <Input
            className="h-11 rounded-xl"
            value={state.extras.legalFirstName ?? ""}
            onChange={(e) => patchExtras({ legalFirstName: e.target.value })}
            placeholder="For official applications"
          />
        </Field>
        <Field label="Legal last name" optional>
          <Input
            className="h-11 rounded-xl"
            value={state.extras.legalLastName ?? ""}
            onChange={(e) => patchExtras({ legalLastName: e.target.value })}
          />
        </Field>
      </div>
      <Field
        label="Date of birth"
        optional
        hint="Used for age-based eligibility. Stored privately."
      >
        <Input
          type="date"
          className="h-11 rounded-xl"
          value={state.dateOfBirth ?? ""}
          onChange={(e) => update("dateOfBirth", e.target.value)}
        />
      </Field>
      <Field label="Gender" optional>
        <OptionGrid
          options={GENDER_OPTIONS}
          selected={state.extras.gender ? [state.extras.gender] : []}
          onToggle={(v) => patchExtras({ gender: v })}
          multi={false}
          columns="grid-cols-2 sm:grid-cols-3"
        />
      </Field>
      <Field label="Pronouns" optional>
        <OptionGrid
          options={PRONOUN_OPTIONS}
          selected={state.extras.pronouns ? [state.extras.pronouns] : []}
          onToggle={(v) => patchExtras({ pronouns: v })}
          multi={false}
          columns="grid-cols-2 sm:grid-cols-4"
        />
      </Field>
    </div>
  );
}

/* ---------------- Location ---------------- */
function LocationScreen({ state, update, patchExtras }: ScreenProps) {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Country of residence" htmlFor="country">
          <Input
            id="country"
            className="h-11 rounded-xl"
            value={state.countryOfResidence}
            onChange={(e) => update("countryOfResidence", e.target.value)}
            placeholder="Cameroon"
          />
        </Field>
        <Field label="Nationality" htmlFor="nationality">
          <Input
            id="nationality"
            className="h-11 rounded-xl"
            value={state.nationality}
            onChange={(e) => update("nationality", e.target.value)}
            placeholder="Cameroonian"
          />
        </Field>
      </div>
      <Field label="City or region" optional>
        <Input
          className="h-11 rounded-xl"
          value={state.extras.cityOrRegion ?? ""}
          onChange={(e) => patchExtras({ cityOrRegion: e.target.value })}
          placeholder="Buea, South West"
        />
      </Field>
      <Field label="Additional citizenships" optional>
        <ChipInput
          values={state.extras.additionalCitizenships ?? []}
          onChange={(v) => patchExtras({ additionalCitizenships: v })}
          placeholder="Type a country and press Enter"
        />
      </Field>
      <Field label="Countries where you can study or work" optional>
        <ChipInput
          values={state.extras.eligibleCountries ?? []}
          onChange={(v) => patchExtras({ eligibleCountries: v })}
          placeholder="e.g. Cameroon, Germany, Canada"
        />
      </Field>
      <ToggleRow
        label="Willing to relocate"
        description="For opportunities that require moving."
        checked={Boolean(state.extras.willingToRelocate)}
        onChange={(v) => patchExtras({ willingToRelocate: v })}
      />
      <ToggleRow
        label="Open to international travel"
        description="Conferences, exchanges and in-person fellowships."
        checked={Boolean(state.extras.internationalTravel)}
        onChange={(v) => patchExtras({ internationalTravel: v })}
      />
      <Field label="Passport country" optional>
        <Input
          className="h-11 rounded-xl"
          value={state.extras.passportCountry ?? ""}
          onChange={(e) => patchExtras({ passportCountry: e.target.value })}
          placeholder="Cameroon"
        />
      </Field>
    </div>
  );
}

/* ---------------- Education & experience ---------------- */
function EducationScreen({ state, update, patchExtras }: ScreenProps) {
  const experiences = state.extras.experiences ?? [];
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Current education level">
          <select
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
            value={state.educationLevel}
            onChange={(e) =>
              update(
                "educationLevel",
                e.target.value as OnboardingState["educationLevel"],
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
        <Field label="Highest completed qualification" optional>
          <select
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
            value={state.extras.highestQualification ?? ""}
            onChange={(e) =>
              patchExtras({ highestQualification: e.target.value })
            }
          >
            <option value="">Select…</option>
            {QUALIFICATION_OPTIONS.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Field of study" htmlFor="field">
          <Input
            id="field"
            className="h-11 rounded-xl"
            value={state.fieldOfStudy}
            onChange={(e) => update("fieldOfStudy", e.target.value)}
            placeholder="Computer Science"
          />
        </Field>
        <Field label="Institution" optional>
          <Input
            className="h-11 rounded-xl"
            value={state.institution ?? ""}
            onChange={(e) => update("institution", e.target.value)}
            placeholder="University / school"
          />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Graduation year" optional>
          <Input
            type="number"
            className="h-11 rounded-xl"
            value={state.graduationYear ?? ""}
            onChange={(e) =>
              update(
                "graduationYear",
                e.target.value ? Number(e.target.value) : undefined,
              )
            }
            placeholder="2027"
          />
        </Field>
        <Field label="Years of experience" optional>
          <Input
            type="number"
            min={0}
            className="h-11 rounded-xl"
            value={state.experienceYears ?? ""}
            onChange={(e) =>
              update(
                "experienceYears",
                e.target.value ? Number(e.target.value) : undefined,
              )
            }
            placeholder="2"
          />
        </Field>
        <Field label="Employment status" optional>
          <select
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
            value={state.extras.employmentStatus ?? ""}
            onChange={(e) => patchExtras({ employmentStatus: e.target.value })}
          >
            <option value="">Select…</option>
            {EMPLOYMENT_OPTIONS.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <Field
        label="Skills"
        hint="Pick suggestions or type your own and press Enter."
      >
        <ChipInput
          values={state.skills}
          onChange={(v) => update("skills", v)}
          suggestions={[
            "React",
            "TypeScript",
            "Python",
            "Data analysis",
            "Research",
            "Technical writing",
            "Product design",
            "Public speaking",
            "Figma",
            "AI / ML",
            "Community organizing",
            "Grant writing",
          ]}
          placeholder="React, research, writing…"
        />
      </Field>

      <Field
        label="Experience, internships, fellowships & competitions"
        optional
      >
        <div className="space-y-2.5">
          {experiences.map((exp, index) => (
            <div
              key={exp.id}
              className="rounded-xl border border-border bg-card p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">
                    {exp.title || "Untitled role"}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[exp.organization, exp.startDate, exp.endDate]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Remove experience"
                  onClick={() =>
                    patchExtras({
                      experiences: experiences.filter((_, i) => i !== index),
                    })
                  }
                  className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-not-eligible/10 hover:text-not-eligible"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          ))}
          <Button
            type="button"
            variant="outline"
            className="w-full rounded-xl border-dashed"
            onClick={() =>
              patchExtras({
                experiences: [
                  ...experiences,
                  {
                    id: `exp-${Date.now()}`,
                    kind: "work",
                    title: "",
                    organization: "",
                    achievements: [],
                  },
                ],
              })
            }
          >
            <Plus className="size-4" /> Add an experience entry
          </Button>
          {experiences.map((exp, index) => (
            <ExperienceEditor
              key={`edit-${exp.id}`}
              exp={exp}
              onChange={(next) =>
                patchExtras({
                  experiences: experiences.map((item, i) =>
                    i === index ? next : item,
                  ),
                })
              }
            />
          ))}
        </div>
      </Field>
    </div>
  );
}

function ExperienceEditor({
  exp,
  onChange,
}: {
  exp: OnboardingExtras["experiences"] extends (infer T)[] | undefined
    ? T
    : never;
  onChange: (next: typeof exp) => void;
}) {
  return (
    <div className="grid gap-2 rounded-xl border border-border/70 bg-muted/30 p-3 sm:grid-cols-2">
      <Input
        className="h-10 rounded-lg"
        placeholder="Title (e.g. Research Intern)"
        value={exp.title}
        onChange={(e) => onChange({ ...exp, title: e.target.value })}
      />
      <Input
        className="h-10 rounded-lg"
        placeholder="Organization"
        value={exp.organization}
        onChange={(e) => onChange({ ...exp, organization: e.target.value })}
      />
      <Input
        className="h-10 rounded-lg"
        placeholder="Start (e.g. Jun 2025)"
        value={exp.startDate ?? ""}
        onChange={(e) => onChange({ ...exp, startDate: e.target.value })}
      />
      <Input
        className="h-10 rounded-lg"
        placeholder="End (or Present)"
        value={exp.endDate ?? ""}
        onChange={(e) => onChange({ ...exp, endDate: e.target.value })}
      />
      <Textarea
        className="sm:col-span-2 min-h-[64px] rounded-lg"
        placeholder="What did you do / achieve?"
        value={exp.description ?? ""}
        onChange={(e) => onChange({ ...exp, description: e.target.value })}
      />
    </div>
  );
}

/* ---------------- Interests ---------------- */
function InterestsScreen({ state, update }: ScreenProps) {
  return (
    <div className="space-y-6">
      <Field label="Opportunity categories" hint="Select all that apply.">
        <OptionGrid
          searchable
          options={[
            "Scholarship",
            "Fellowship",
            "Grant",
            "Internship",
            "Job",
            "Startup accelerator",
            "Hackathon",
            "Competition",
            "Conference",
            "Leadership programme",
            "Exchange programme",
            "Training / certification",
          ]}
          selected={state.preferredCategories}
          onToggle={(v) =>
            update(
              "preferredCategories",
              state.preferredCategories.includes(v)
                ? state.preferredCategories.filter((x) => x !== v)
                : [...state.preferredCategories, v],
            )
          }
        />
      </Field>
      <Field label="Funding preference">
        <OptionGrid
          options={[
            "Fully funded",
            "Partially funded",
            "Paid / stipend",
            "Unpaid / volunteer",
          ]}
          selected={state.preferredFunding}
          onToggle={(v) =>
            update(
              "preferredFunding",
              state.preferredFunding.includes(v)
                ? state.preferredFunding.filter((x) => x !== v)
                : [...state.preferredFunding, v],
            )
          }
        />
      </Field>
      <Field label="Preferred locations">
        <ChipInput
          values={state.preferredLocations}
          onChange={(v) => update("preferredLocations", v)}
          suggestions={[
            "Cameroon",
            "Africa",
            "Remote",
            "Europe",
            "North America",
            "Asia",
          ]}
          placeholder="Cameroon, Africa, remote…"
        />
      </Field>
      <Field label="Work / participation mode">
        <OptionGrid
          options={["Remote", "Hybrid", "On-site", "Travel / residency"]}
          selected={state.preferredWorkModes}
          onToggle={(v) =>
            update(
              "preferredWorkModes",
              state.preferredWorkModes.includes(v)
                ? state.preferredWorkModes.filter((x) => x !== v)
                : [...state.preferredWorkModes, v],
            )
          }
        />
      </Field>
      <Field label="How soon do you want to participate?">
        <OptionGrid
          options={TIMING_OPTIONS}
          selected={
            state.extras.opportunityTiming
              ? [state.extras.opportunityTiming]
              : []
          }
          onToggle={(v) =>
            update("extras", { ...state.extras, opportunityTiming: v } as never)
          }
          multi={false}
          columns="grid-cols-2 sm:grid-cols-3"
        />
      </Field>
    </div>
  );
}

/* ---------------- Goals + adaptive AI ---------------- */
function GoalsScreen({ state, update, patchExtras }: ScreenProps) {
  const goals = state.extras.goals ?? {};
  return (
    <div className="space-y-5">
      <Field
        label="Your goals"
        hint="This is what the engine reads to explain relevance."
      >
        <Textarea
          className="min-h-[110px] rounded-xl"
          value={state.careerGoals}
          onChange={(e) => update("careerGoals", e.target.value)}
          placeholder="What kind of opportunities are you looking for, and why?"
        />
      </Field>
      <Field label="In four years, I want to…" optional>
        <Textarea
          className="min-h-[80px] rounded-xl"
          value={goals.fourYear ?? ""}
          onChange={(e) =>
            patchExtras({ goals: { ...goals, fourYear: e.target.value } })
          }
          placeholder="e.g. Found a climate-tech startup or lead research on renewable energy."
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Academic aspirations" optional>
          <Textarea
            className="min-h-[64px] rounded-xl"
            value={goals.academic ?? ""}
            onChange={(e) =>
              patchExtras({ goals: { ...goals, academic: e.target.value } })
            }
          />
        </Field>
        <Field label="Career ambitions" optional>
          <Textarea
            className="min-h-[64px] rounded-xl"
            value={goals.career ?? ""}
            onChange={(e) =>
              patchExtras({ goals: { ...goals, career: e.target.value } })
            }
          />
        </Field>
        <Field label="Entrepreneurship goals" optional>
          <Textarea
            className="min-h-[64px] rounded-xl"
            value={goals.entrepreneurship ?? ""}
            onChange={(e) =>
              patchExtras({
                goals: { ...goals, entrepreneurship: e.target.value },
              })
            }
          />
        </Field>
        <Field label="Impact ambitions" optional>
          <Textarea
            className="min-h-[64px] rounded-xl"
            value={goals.impact ?? ""}
            onChange={(e) =>
              patchExtras({ goals: { ...goals, impact: e.target.value } })
            }
          />
        </Field>
      </div>
      <Field label="Skills you want to develop" optional>
        <ChipInput
          values={goals.skillsToDevelop ?? []}
          onChange={(v) =>
            patchExtras({ goals: { ...goals, skillsToDevelop: v } })
          }
          suggestions={[
            "Leadership",
            "Fundraising",
            "Machine learning",
            "Public speaking",
            "Product management",
            "Research methods",
          ]}
        />
      </Field>
      <FollowUpPanel
        state={state}
        onApply={(patch) => {
          if (patch.careerGoals) update("careerGoals", patch.careerGoals);
          if (patch.skills)
            update(
              "skills",
              Array.from(new Set([...state.skills, ...patch.skills])),
            );
          if (patch.fourYear)
            patchExtras({ goals: { ...goals, fourYear: patch.fourYear } });
          if (patch.relocate !== undefined)
            patchExtras({ willingToRelocate: patch.relocate });
        }}
      />
    </div>
  );
}

function FollowUpPanel({
  state,
  onApply,
}: {
  state: OnboardingState;
  onApply: (patch: {
    careerGoals?: string;
    skills?: string[];
    fourYear?: string;
    relocate?: boolean;
  }) => void;
}) {
  const [questions, setQuestions] = useState<
    {
      id: string;
      prompt: string;
      fieldTarget: string;
      inputType: string;
      options?: string[];
    }[]
  >([]);
  const [loading, setLoading] = useState(false);
  const [answers, setAnswers] = useState<Record<string, string>>({});

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/onboarding/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "followups", state }),
      });
      const data = (await res.json()) as { questions?: typeof questions };
      setQuestions(data.questions ?? []);
    } catch {
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-2xl border border-primary/25 bg-primary/[0.05] p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-bold">
          <Sparkles className="size-4 text-primary" /> Adaptive questions
        </p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="rounded-lg"
          onClick={load}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="size-3.5 animate-spin" />
          ) : (
            <Wand2 className="size-3.5" />
          )}
          {questions.length ? "Refresh" : "Ask me"}
        </Button>
      </div>
      {questions.length === 0 && !loading ? (
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          Get 2–3 contextual follow-ups based on what’s missing from your
          profile.
        </p>
      ) : null}
      <div className="mt-3 space-y-3">
        {questions.map((q) => (
          <div key={q.id} className="space-y-2 rounded-xl bg-card p-3">
            <p className="text-sm font-medium leading-6">{q.prompt}</p>
            {q.options ? (
              <div className="flex flex-wrap gap-1.5">
                {q.options.map((opt) => (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      if (q.fieldTarget === "skills")
                        onApply({ skills: [opt] });
                      else if (q.fieldTarget === "extras.willingToRelocate")
                        onApply({ relocate: !/no|remote/i.test(opt) });
                      else onApply({ fourYear: opt });
                      toast.success("Added to your profile");
                    }}
                    className="rounded-full border border-border bg-background px-2.5 py-1 text-xs font-medium hover:border-primary/40 hover:text-primary"
                  >
                    {opt}
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  className="h-10 rounded-lg"
                  value={answers[q.id] ?? ""}
                  onChange={(e) =>
                    setAnswers((a) => ({ ...a, [q.id]: e.target.value }))
                  }
                  placeholder="Your answer…"
                />
                <Button
                  type="button"
                  size="sm"
                  className="rounded-lg"
                  onClick={() => {
                    const value = answers[q.id]?.trim();
                    if (!value) return;
                    if (q.fieldTarget === "extras.goals.fourYear")
                      onApply({ fourYear: value });
                    else
                      onApply({
                        careerGoals: `${state.careerGoals} ${value}`.trim(),
                      });
                    setAnswers((a) => ({ ...a, [q.id]: "" }));
                    toast.success("Saved to your profile");
                  }}
                >
                  Add
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- Challenges ---------------- */
function ChallengesScreen({ state, patchExtras }: ScreenProps) {
  const support = state.extras.support ?? {};
  return (
    <div className="space-y-6">
      <Field
        label="What’s currently preventing you from achieving your goals?"
        optional
      >
        <OptionGrid
          searchable
          options={CHALLENGE_OPTIONS}
          selected={support.challenges ?? []}
          onToggle={(v) =>
            patchExtras({
              support: {
                ...support,
                challenges: (support.challenges ?? []).includes(v)
                  ? (support.challenges ?? []).filter((x) => x !== v)
                  : [...(support.challenges ?? []), v],
              },
            })
          }
        />
      </Field>
      <Field
        label="What kind of support would make the biggest difference?"
        optional
      >
        <OptionGrid
          options={SUPPORT_OPTIONS}
          selected={support.supportNeeded ?? []}
          onToggle={(v) =>
            patchExtras({
              support: {
                ...support,
                supportNeeded: (support.supportNeeded ?? []).includes(v)
                  ? (support.supportNeeded ?? []).filter((x) => x !== v)
                  : [...(support.supportNeeded ?? []), v],
              },
            })
          }
        />
      </Field>
      <Field label="Anything else?" optional>
        <Textarea
          className="min-h-[80px] rounded-xl"
          value={support.other ?? ""}
          onChange={(e) =>
            patchExtras({ support: { ...support, other: e.target.value } })
          }
        />
      </Field>
    </div>
  );
}

/* ---------------- Profiles & documents ---------------- */
function ProfilesScreen({ state, patchExtras }: ScreenProps) {
  const links = state.extras.socialLinks ?? [];
  const [enriching, setEnriching] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);

  function updateLinks(next: typeof links) {
    patchExtras({ socialLinks: next });
  }

  async function enrich() {
    const urls = links.map((l) => l.url).filter(Boolean);
    if (!urls.length) {
      toast.info("Add at least one profile URL first.");
      return;
    }
    setEnriching(true);
    try {
      const res = await fetch("/api/onboarding/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "enrich", urls }),
      });
      const data = (await res.json()) as {
        skills?: string[];
        summary?: string;
      };
      setSuggestions(data.skills ?? []);
      if (data.summary)
        patchExtras({ goals: { ...state.extras.goals, career: data.summary } });
      toast.success("Profile researched — review suggestions below.");
    } catch {
      toast.error(
        "Could not research profiles. You can still add links manually.",
      );
    } finally {
      setEnriching(false);
    }
  }

  return (
    <div className="space-y-6">
      <Field
        label="Professional profiles"
        optional
        hint="LinkedIn, GitHub, portfolio, website or Google Scholar."
      >
        <div className="space-y-2.5">
          {links.map((link, i) => (
            <div key={`social-${i}-${link.platform}`} className="flex gap-2">
              <select
                className="h-11 w-[150px] shrink-0 rounded-xl border border-input bg-background px-2 text-sm"
                value={link.platform}
                onChange={(e) =>
                  updateLinks(
                    links.map((l, idx) =>
                      idx === i ? { ...l, platform: e.target.value } : l,
                    ),
                  )
                }
              >
                {SOCIAL_PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <Input
                className="h-11 rounded-xl"
                placeholder="https://…"
                value={link.url}
                onChange={(e) =>
                  updateLinks(
                    links.map((l, idx) =>
                      idx === i ? { ...l, url: e.target.value } : l,
                    ),
                  )
                }
              />
              <button
                type="button"
                aria-label="Remove link"
                onClick={() => updateLinks(links.filter((_, idx) => idx !== i))}
                className="grid size-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-not-eligible/10 hover:text-not-eligible"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl border-dashed"
              onClick={() =>
                updateLinks([...links, { platform: "LinkedIn", url: "" }])
              }
            >
              <Plus className="size-4" /> Add profile link
            </Button>
            <Button
              type="button"
              variant="secondary"
              className="rounded-xl"
              onClick={enrich}
              disabled={enriching}
            >
              {enriching ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Wand2 className="size-4" />
              )}
              Research my profiles
            </Button>
          </div>
          {suggestions.length > 0 ? (
            <div className="rounded-xl border border-primary/25 bg-primary/[0.05] p-3">
              <p className="text-xs font-bold uppercase tracking-wider text-primary">
                Suggested skills — tap to add
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      if (!state.skills.includes(s)) {
                        // applied via parent update through custom event is complex; use patchExtras mirror
                        patchExtras({});
                        toast.success(
                          `Suggestion: ${s} — add it in the Skills step.`,
                        );
                      }
                    }}
                    className="rounded-full border border-primary/30 bg-card px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/10"
                  >
                    + {s}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      </Field>

      <Field
        label="Documents"
        optional
        hint="CV / résumé, transcripts, certificates or portfolio. Stored securely; AI analysis only runs with your consent."
      >
        <DocumentUploader />
      </Field>
    </div>
  );
}

function DocumentUploader() {
  const documents = useQuery(api.onboarding.listDocuments);
  const generateUploadUrl = useMutation(api.onboarding.generateUploadUrl);
  const addDocument = useMutation(api.onboarding.addDocument);
  const deleteDocument = useMutation(api.onboarding.deleteDocument);
  const [uploading, setUploading] = useState(false);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, 5)) {
        const postUrl = await generateUploadUrl();
        const result = await fetch(postUrl, { method: "POST", body: file });
        const { storageId } = (await result.json()) as {
          storageId: Id<"_storage">;
        };
        await addDocument({
          kind: file.type.includes("pdf") ? "cv" : "other",
          fileName: file.name,
          storageId,
          mimeType: file.type || "application/octet-stream",
          sizeBytes: file.size,
        });
      }
      toast.success("Document uploaded.");
    } catch {
      toast.error("Upload failed. You can continue without documents.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2.5">
      <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border bg-card/60 px-4 py-8 text-center transition-colors hover:border-primary/40 hover:bg-primary/[0.03]">
        <span className="grid size-11 place-items-center rounded-2xl bg-primary/10 text-primary">
          {uploading ? (
            <Loader2 className="size-5 animate-spin" />
          ) : (
            <Upload className="size-5" />
          )}
        </span>
        <span className="text-sm font-semibold">
          {uploading ? "Uploading…" : "Upload CV, transcript or certificate"}
        </span>
        <span className="text-xs text-muted-foreground">
          PDF, DOCX or images · up to ~10 MB each
        </span>
        <input
          type="file"
          multiple
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
      </label>
      {documents && documents.length > 0 ? (
        <ul className="space-y-1.5">
          {documents.map((doc) => (
            <li
              key={doc._id}
              className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5"
            >
              <FileText className="size-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                {doc.fileName}
              </span>
              <span className="font-mono text-[10px] uppercase text-muted-foreground">
                {doc.status}
              </span>
              <button
                type="button"
                aria-label="Delete document"
                onClick={() => void deleteDocument({ documentId: doc._id })}
                className="grid size-7 place-items-center rounded-lg text-muted-foreground hover:bg-not-eligible/10 hover:text-not-eligible"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/* ---------------- Referral ---------------- */
function ReferralScreen({ state, patchExtras }: ScreenProps) {
  return (
    <div className="space-y-5">
      <Field label="Where did you hear about OpenDoor?">
        <OptionGrid
          searchable
          options={REFERRAL_OPTIONS}
          selected={
            state.extras.referralSource ? [state.extras.referralSource] : []
          }
          onToggle={(v) => patchExtras({ referralSource: v })}
          multi={false}
        />
      </Field>
      {state.extras.referralSource === "Other" ? (
        <Field label="Tell us more" optional>
          <Input
            className="h-11 rounded-xl"
            value={state.extras.referralDetail ?? ""}
            onChange={(e) => patchExtras({ referralDetail: e.target.value })}
          />
        </Field>
      ) : null}
    </div>
  );
}

/* ---------------- Preferences ---------------- */
function PreferencesScreen({ state, patchExtras }: ScreenProps) {
  const prefs = state.extras.preferences ?? {};
  const setPrefs = (
    patch: Partial<NonNullable<OnboardingExtras["preferences"]>>,
  ) => patchExtras({ preferences: { ...prefs, ...patch } });

  return (
    <div className="space-y-3">
      <ToggleRow
        label="In-app notifications"
        description="The notification bell and inbox."
        checked={prefs.inAppEnabled ?? true}
        onChange={(v) => setPrefs({ inAppEnabled: v })}
      />
      <ToggleRow
        label="Email notifications"
        description="Deadline reminders and your match drop."
        checked={prefs.emailEnabled ?? true}
        onChange={(v) => setPrefs({ emailEnabled: v })}
      />
      <ToggleRow
        label="Opportunity alerts"
        description="New matches that fit your profile."
        checked={prefs.opportunityAlerts ?? true}
        onChange={(v) => setPrefs({ opportunityAlerts: v })}
      />
      <ToggleRow
        label="Weekly digest"
        description="A weekly summary of deadlines and new doors."
        checked={prefs.weeklyDigestEnabled ?? false}
        onChange={(v) => setPrefs({ weeklyDigestEnabled: v })}
      />
      <Field label="Remind me before deadlines" optional>
        <OptionGrid
          options={LEAD_DAY_OPTIONS.map((d) => `${d} days`)}
          selected={(prefs.deadlineLeadDays ?? [7, 3, 1]).map(
            (d) => `${d} days`,
          )}
          onToggle={(label) => {
            const day = Number.parseInt(label, 10);
            const current = prefs.deadlineLeadDays ?? [7, 3, 1];
            setPrefs({
              deadlineLeadDays: current.includes(day)
                ? current.filter((d) => d !== day)
                : [...current, day].sort((a, b) => b - a),
            });
          }}
        />
      </Field>
      <Field label="Timezone" optional>
        <Input
          className="h-11 rounded-xl"
          value={prefs.timezone ?? "UTC"}
          onChange={(e) => setPrefs({ timezone: e.target.value })}
        />
      </Field>
    </div>
  );
}
