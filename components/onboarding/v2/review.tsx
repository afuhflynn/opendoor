"use client";

import { CheckCircle2, Loader2, Pencil, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  deterministicSummary,
  type OnboardingState,
  type ScreenId,
} from "@/lib/onboarding/flow";
import { calculateProfileCompleteness } from "@/lib/profile/completeness";
import { OnboardingIllustration } from "./illustrations";

export function ReviewScreen({
  state,
  onEdit,
  onConfirm,
  pending,
}: {
  state: OnboardingState;
  onEdit: (id: ScreenId) => void;
  onConfirm: () => void;
  pending: boolean;
}) {
  const [summary, setSummary] = useState<string>(deterministicSummary(state));
  const [aiState, setAiState] = useState<"idle" | "loading" | "ai" | "local">(
    "idle",
  );

  const completeness = useMemo(
    () =>
      calculateProfileCompleteness({
        displayName: state.displayName,
        countryOfResidence: state.countryOfResidence,
        nationality: state.nationality,
        fieldOfStudy: state.fieldOfStudy,
        careerGoals: state.careerGoals,
        skills: state.skills,
        interests: state.interests,
        preferredCategories: state.preferredCategories,
        preferredFunding: state.preferredFunding,
        preferredLocations: state.preferredLocations,
      }),
    [state],
  );

  useEffect(() => {
    let cancelled = false;
    setAiState("loading");
    fetch("/api/onboarding/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "synthesize", state }),
    })
      .then((r) => r.json())
      .then((data: { summary?: string; source?: string }) => {
        if (cancelled) return;
        if (data.summary) {
          setSummary(data.summary);
          setAiState(data.source === "ai" ? "ai" : "local");
        } else {
          setAiState("local");
        }
      })
      .catch(() => !cancelled && setAiState("local"));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const sections: { id: ScreenId; title: string; rows: [string, string][] }[] =
    [
      {
        id: "identity",
        title: "Identity",
        rows: [
          ["Name", state.displayName || "—"],
          [
            "Legal name",
            [state.extras.legalFirstName, state.extras.legalLastName]
              .filter(Boolean)
              .join(" ") || "—",
          ],
          ["Date of birth", state.dateOfBirth || "—"],
          [
            "Gender / pronouns",
            [state.extras.gender, state.extras.pronouns]
              .filter(Boolean)
              .join(" · ") || "—",
          ],
        ],
      },
      {
        id: "location",
        title: "Location",
        rows: [
          ["Residence", state.countryOfResidence || "—"],
          ["Nationality", state.nationality || "—"],
          ["City", state.extras.cityOrRegion || "—"],
          ["Relocate", state.extras.willingToRelocate ? "Yes" : "No"],
        ],
      },
      {
        id: "education",
        title: "Education & experience",
        rows: [
          ["Level", state.educationLevel],
          ["Field", state.fieldOfStudy || "—"],
          ["Institution", state.institution || "—"],
          [
            "Experience",
            state.experienceYears ? `${state.experienceYears} yrs` : "—",
          ],
          ["Entries", String(state.extras.experiences?.length ?? 0)],
        ],
      },
      {
        id: "interests",
        title: "Interests",
        rows: [
          ["Categories", state.preferredCategories.join(", ") || "—"],
          ["Funding", state.preferredFunding.join(", ") || "—"],
          ["Locations", state.preferredLocations.join(", ") || "—"],
          ["Modes", state.preferredWorkModes.join(", ") || "—"],
          ["Skills", state.skills.join(", ") || "—"],
        ],
      },
      {
        id: "goals",
        title: "Goals",
        rows: [
          ["Career goal", state.careerGoals || "—"],
          ["Four-year", state.extras.goals?.fourYear || "—"],
          [
            "Skills to develop",
            state.extras.goals?.skillsToDevelop?.join(", ") || "—",
          ],
        ],
      },
      {
        id: "challenges",
        title: "Support",
        rows: [
          ["Challenges", state.extras.support?.challenges?.join(", ") || "—"],
          [
            "Support needed",
            state.extras.support?.supportNeeded?.join(", ") || "—",
          ],
        ],
      },
      {
        id: "profiles",
        title: "Profiles & documents",
        rows: [
          [
            "Links",
            String(state.extras.socialLinks?.filter((l) => l.url).length ?? 0),
          ],
          ["Referral", state.extras.referralSource || "—"],
        ],
      },
      {
        id: "preferences",
        title: "Notifications",
        rows: [
          [
            "Email",
            state.extras.preferences?.emailEnabled === false ? "Off" : "On",
          ],
          [
            "In-app",
            state.extras.preferences?.inAppEnabled === false ? "Off" : "On",
          ],
          [
            "Digest",
            state.extras.preferences?.weeklyDigestEnabled ? "Weekly" : "Off",
          ],
          [
            "Lead days",
            (state.extras.preferences?.deadlineLeadDays ?? [7, 3, 1]).join(
              ", ",
            ),
          ],
        ],
      },
    ];

  return (
    <div className="space-y-6">
      {/* AI synthesis */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/[0.08] via-card to-secondary/[0.06] p-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-soft">
            {aiState === "loading" ? (
              <Loader2 className="size-5 animate-spin" />
            ) : (
              <Sparkles className="size-5" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 text-sm font-bold">
              Your profile, synthesised
              <span className="rounded-full bg-card px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                {aiState === "ai" ? "AI" : "Deterministic"}
              </span>
            </p>
            <p className="mt-1.5 text-sm leading-7 text-foreground/85">
              {summary}
            </p>
          </div>
        </div>
      </div>

      {/* Completeness */}
      <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold">Profile completeness</p>
          <p className="font-display text-2xl font-bold text-primary">
            {completeness}%
          </p>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all duration-700"
            style={{ width: `${completeness}%` }}
          />
        </div>
      </div>

      {/* Sections */}
      <div className="grid gap-3 md:grid-cols-2">
        {sections.map((section) => (
          <section
            key={section.id}
            className="rounded-2xl border border-border bg-card p-4 shadow-soft"
          >
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                {section.title}
              </h3>
              <button
                type="button"
                onClick={() => onEdit(section.id)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
              >
                <Pencil className="size-3" /> Edit
              </button>
            </div>
            <dl className="space-y-1.5">
              {section.rows.map(([label, value]) => (
                <div
                  key={label}
                  className="flex items-start justify-between gap-3 text-sm"
                >
                  <dt className="shrink-0 text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 text-right font-medium leading-5">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-eligible/30 bg-eligible/[0.07] p-4">
        <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-eligible" />
        <p className="text-sm leading-6 text-foreground/85">
          By confirming, OpenDoor computes your eligibility against every
          published opportunity and schedules your first match drop in 24 hours.
          You can edit anything later in your profile.
        </p>
      </div>

      <Button
        size="lg"
        onClick={onConfirm}
        disabled={pending}
        className="h-13 w-full rounded-2xl py-3.5 text-base font-bold shadow-soft"
      >
        {pending ? (
          <Loader2 className="size-5 animate-spin" />
        ) : (
          <CheckCircle2 className="size-5" />
        )}
        {pending ? "Saving your profile…" : "Confirm & schedule my match drop"}
      </Button>
    </div>
  );
}

export function HandoffScreen({
  firstMatchDropAt,
  opportunityCount,
  onDashboard,
  onBrowse,
}: {
  firstMatchDropAt: number;
  opportunityCount: number | undefined;
  onDashboard: () => void;
  onBrowse: () => void;
}) {
  const dropDate = new Date(firstMatchDropAt);
  return (
    <div className="mx-auto max-w-2xl space-y-7 text-center">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      >
        <OnboardingIllustration
          name="sunrise"
          className="mx-auto w-full max-w-md"
        />
      </motion.div>
      <div className="space-y-3">
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.28em] text-primary">
          You’re in
        </p>
        <h2 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
          Your first match drop lands in 24 hours.
        </h2>
        <p className="mx-auto max-w-xl text-[15px] leading-7 text-muted-foreground">
          We’ll evaluate your profile against every published opportunity,
          prepare eligibility receipts, and watch sources for changes.
        </p>
      </div>

      <div className="grid gap-3 text-left sm:grid-cols-3">
        <HandoffStat
          label="Match drop"
          value={dropDate.toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          })}
        />
        <HandoffStat
          label="Index size"
          value={
            opportunityCount === undefined
              ? "…"
              : `${opportunityCount} opportunities`
          }
        />
        <HandoffStat label="What’s next" value="Eligibility receipts" />
      </div>

      <div className="flex flex-col justify-center gap-3 sm:flex-row">
        <Button
          size="lg"
          onClick={onDashboard}
          className="h-12 rounded-2xl px-7 text-base font-bold shadow-soft"
        >
          Go to dashboard
        </Button>
        <Button
          size="lg"
          variant="outline"
          onClick={onBrowse}
          className="h-12 rounded-2xl px-7 text-base font-bold"
        >
          Browse opportunities
        </Button>
      </div>
    </div>
  );
}

function HandoffStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4 shadow-soft">
      <p className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
        {label}
      </p>
      <p className="mt-1.5 text-sm font-bold leading-5">{value}</p>
    </div>
  );
}
