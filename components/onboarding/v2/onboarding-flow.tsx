"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { api } from "@/convex/_generated/api";
import {
  type Depth,
  defaultState,
  hydrateState,
  type OnboardingExtras,
  type OnboardingState,
  SCREENS,
  type ScreenId,
  screenError,
  visibleScreens,
} from "@/lib/onboarding/flow";
import { cn } from "@/lib/utils";
import { OnboardingIllustration, SCREEN_ILLUSTRATION } from "./illustrations";
import { HandoffScreen, ReviewScreen } from "./review";
import { OnboardingScreen } from "./screens";

export function OnboardingFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const reduceMotion = useReducedMotion();

  const savedDraft = useQuery(api.profiles.getMyDraft, {});
  const profile = useQuery(api.profiles.getMine, {});
  const opportunityCount = useQuery(api.opportunities.countPublished, {});
  const saveDraft = useMutation(api.profiles.saveDraft);
  const updatePreferences = useMutation(api.notifications.updatePreferences);
  const createWelcome = useMutation(api.notifications.createWelcome);

  const [depth, setDepth] = useState<Depth>("full");
  const [screenId, setScreenId] = useState<ScreenId>("welcome");
  const [state, setState] = useState<OnboardingState>(defaultState);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [handoff, setHandoff] = useState<{ firstMatchDropAt: number } | null>(
    null,
  );
  const [draftStatus, setDraftStatus] = useState<"idle" | "saving" | "saved">(
    "idle",
  );
  const [direction, setDirection] = useState(1);

  const hydratedRef = useRef(false);
  const dirtyRef = useRef(false);

  const screens = useMemo(() => visibleScreens(depth), [depth]);
  const currentIndex = screens.findIndex((s) => s.id === screenId);
  const currentScreen = SCREENS.find((s) => s.id === screenId);

  // Completed users shouldn't redo onboarding unless explicitly editing.
  useEffect(() => {
    if (profile?.onboardingCompletedAt && !searchParams.get("edit")) {
      router.replace(nextParam?.startsWith("/") ? nextParam : "/dashboard");
    }
  }, [profile, router, nextParam, searchParams]);

  // Hydrate draft once.
  useEffect(() => {
    if (hydratedRef.current || savedDraft === undefined) return;
    hydratedRef.current = true;
    if (savedDraft)
      setState(hydrateState(savedDraft as Partial<OnboardingState>));
  }, [savedDraft]);

  // Debounced autosave of the full state (core + extras).
  const payload = useMemo(() => {
    const { extras, ...core } = state;
    return { ...core, extras } as never;
  }, [state]);

  useEffect(() => {
    if (!hydratedRef.current || !dirtyRef.current || handoff) return;
    setDraftStatus("saving");
    const timer = window.setTimeout(() => {
      saveDraft({ draft: payload })
        .then(() => setDraftStatus("saved"))
        .catch(() => setDraftStatus("idle"));
    }, 800);
    return () => window.clearTimeout(timer);
  }, [payload, handoff, saveDraft]);

  function update<K extends keyof OnboardingState>(
    key: K,
    value: OnboardingState[K],
  ) {
    dirtyRef.current = true;
    setState((s) => ({ ...s, [key]: value }));
  }

  function patchExtras(patch: Partial<OnboardingExtras>) {
    dirtyRef.current = true;
    setState((s) => ({ ...s, extras: { ...s.extras, ...patch } }));
  }

  function goTo(id: ScreenId, dir = 1) {
    setDirection(dir);
    setError(null);
    setScreenId(id);
    if (typeof window !== "undefined")
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  }

  function handleStart() {
    goTo("identity", 1);
  }

  function handleBack() {
    if (screenId === "identity") return goTo("welcome", -1);
    const idx = screens.findIndex((s) => s.id === screenId);
    if (idx > 0) goTo(screens[idx - 1].id, -1);
  }

  function handleSkip() {
    const idx = screens.findIndex((s) => s.id === screenId);
    if (idx >= 0 && idx < screens.length - 1) goTo(screens[idx + 1].id, 1);
  }

  async function handleNext() {
    setError(null);
    // Review screen confirms.
    if (screenId === "review") return handleConfirm();

    const validationError = screenError(screenId, state);
    if (validationError) {
      setError(validationError);
      return;
    }
    // Persist before advancing.
    if (dirtyRef.current) {
      try {
        await saveDraft({ draft: payload });
        setDraftStatus("saved");
      } catch {
        /* autosave retry later */
      }
    }
    const idx = screens.findIndex((s) => s.id === screenId);
    if (idx >= 0 && idx < screens.length - 1) goTo(screens[idx + 1].id, 1);
  }

  async function handleConfirm() {
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/onboarding/complete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const res = (await response.json().catch(() => null)) as {
        firstMatchDropAt?: number;
        message?: string;
      } | null;
      if (!response.ok || !res?.firstMatchDropAt) {
        throw new Error(res?.message ?? "Could not save your profile.");
      }

      // Best-effort notification preferences from the Preferences screen.
      const prefs = state.extras.preferences;
      if (prefs) {
        await updatePreferences({
          emailEnabled: prefs.emailEnabled ?? true,
          inAppEnabled: prefs.inAppEnabled ?? true,
          deadlineLeadDays: prefs.deadlineLeadDays ?? [7, 3, 1],
          timezone: prefs.timezone ?? "UTC",
        }).catch(() => {});
      }

      // Seed the notification inbox so the bell is alive immediately.
      await createWelcome({}).catch(() => {});

      setHandoff({ firstMatchDropAt: res.firstMatchDropAt });
      setScreenId("handoff");
      toast.success("Profile saved — your first match drop is scheduled.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save your profile.");
    } finally {
      setPending(false);
    }
  }

  /* ---------- Handoff ---------- */
  if (handoff && screenId === "handoff") {
    return (
      <div className="mx-auto flex min-h-[80vh] w-full max-w-3xl items-center px-4 py-10">
        <HandoffScreen
          firstMatchDropAt={handoff.firstMatchDropAt}
          opportunityCount={opportunityCount}
          onDashboard={() =>
            router.push(nextParam?.startsWith("/") ? nextParam : "/dashboard")
          }
          onBrowse={() => router.push("/opportunities")}
        />
      </div>
    );
  }

  /* ---------- Welcome (centered, no rail) ---------- */
  if (screenId === "welcome") {
    return (
      <div className="relative mx-auto flex min-h-[88vh] w-full max-w-5xl flex-col items-center justify-center gap-8 px-4 py-12">
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="w-full"
        >
          <OnboardingIllustration
            name="door"
            className="mx-auto w-full max-w-lg drop-shadow-sm"
          />
        </motion.div>
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="w-full"
        >
          <OnboardingScreen
            id="welcome"
            state={state}
            update={update}
            patchExtras={patchExtras}
            depth={depth}
            chooseDepth={setDepth}
            onStart={handleStart}
          />
        </motion.div>
      </div>
    );
  }

  /* ---------- Form + review layout ---------- */
  const isReview = screenId === "review";
  const illustration = SCREEN_ILLUSTRATION[screenId] ?? "door";
  const progressPct = Math.round(((currentIndex + 1) / screens.length) * 100);

  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-8 lg:grid-cols-[280px_1fr] lg:py-12">
      {/* Progress rail */}
      <aside className="hidden lg:block">
        <div className="sticky top-24 space-y-5 rounded-3xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center gap-3">
            <OnboardingIllustration
              name={illustration}
              className="h-20 w-28 shrink-0"
            />
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
                Step {currentIndex + 1} / {screens.length}
              </p>
              <p className="mt-1 font-display text-lg font-bold leading-tight">
                {currentScreen?.title}
              </p>
            </div>
          </div>
          <Progress value={progressPct} className="h-2" />
          <ol className="max-h-[42vh] space-y-1 overflow-y-auto pr-1">
            {screens.map((s, i) => {
              const done = i < currentIndex;
              const active = s.id === screenId;
              return (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() =>
                      i <= currentIndex && goTo(s.id, i > currentIndex ? 1 : -1)
                    }
                    disabled={i > currentIndex}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-[13px] font-medium transition-colors",
                      active
                        ? "bg-primary/10 text-foreground"
                        : done
                          ? "text-foreground/75 hover:bg-muted"
                          : "cursor-not-allowed text-muted-foreground/50",
                    )}
                  >
                    <span
                      className={cn(
                        "grid size-5 shrink-0 place-items-center rounded-full text-[10px] font-bold",
                        active
                          ? "bg-primary text-primary-foreground"
                          : done
                            ? "bg-eligible text-eligible-foreground"
                            : "bg-muted text-muted-foreground",
                      )}
                    >
                      {done ? (
                        <Check className="size-3" strokeWidth={3} />
                      ) : (
                        i + 1
                      )}
                    </span>
                    <span className="truncate">{s.title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p
            className="flex items-center gap-1.5 text-[11px] text-muted-foreground"
            aria-live="polite"
          >
            {draftStatus === "saving" ? (
              <>
                <Loader2 className="size-3 animate-spin" /> Saving draft…
              </>
            ) : draftStatus === "saved" ? (
              <>
                <Check className="size-3 text-eligible" /> Draft saved
              </>
            ) : (
              "Progress autosaves"
            )}
          </p>
        </div>
      </aside>

      {/* Content card */}
      <div className="flex min-w-0 flex-col">
        {/* Mobile progress */}
        <div className="mb-4 space-y-2 lg:hidden">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-bold uppercase tracking-wider text-primary">
              Step {currentIndex + 1} / {screens.length}
            </span>
            <span className="text-muted-foreground">{progressPct}%</span>
          </div>
          <Progress value={progressPct} className="h-2" />
        </div>

        <div className="relative flex-1 overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={screenId}
              custom={direction}
              initial={reduceMotion ? false : { opacity: 0, x: direction * 28 }}
              animate={{ opacity: 1, x: 0 }}
              exit={
                reduceMotion ? undefined : { opacity: 0, x: direction * -20 }
              }
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
              className="p-5 sm:p-8"
            >
              {!isReview && currentScreen ? (
                <div className="mb-6 flex items-start gap-4">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-primary">
                      {currentScreen.eyebrow}
                    </p>
                    <h2 className="font-display text-2xl font-bold tracking-tight sm:text-[30px]">
                      {currentScreen.title}
                    </h2>
                    {currentScreen.description ? (
                      <p className="max-w-2xl text-sm leading-6 text-muted-foreground">
                        {currentScreen.description}
                      </p>
                    ) : null}
                  </div>
                  <OnboardingIllustration
                    name={illustration}
                    className="hidden h-24 w-32 shrink-0 sm:block"
                  />
                </div>
              ) : null}

              {isReview ? (
                <ReviewScreen
                  state={state}
                  pending={pending}
                  onEdit={(id) => goTo(id, -1)}
                  onConfirm={handleConfirm}
                />
              ) : (
                <OnboardingScreen
                  id={screenId}
                  state={state}
                  update={update}
                  patchExtras={patchExtras}
                  depth={depth}
                  chooseDepth={setDepth}
                  onStart={handleStart}
                />
              )}

              {error ? (
                <p
                  role="alert"
                  className="mt-5 rounded-xl border border-not-eligible/30 bg-not-eligible/[0.07] px-4 py-2.5 text-sm font-medium text-not-eligible"
                >
                  {error}
                </p>
              ) : null}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Sticky bottom navigation (im3 reference) */}
        {!isReview ? (
          <div className="sticky bottom-3 z-20 mt-4">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card/90 p-2.5 shadow-float backdrop-blur-xl">
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-xl px-4"
                onClick={handleBack}
              >
                <ArrowLeft className="size-4" /> Back
              </Button>

              <div className="flex items-center gap-2">
                {currentScreen?.optional ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11 rounded-xl px-4 text-muted-foreground"
                    onClick={handleSkip}
                  >
                    Skip this step
                  </Button>
                ) : null}
                <Button
                  type="button"
                  onClick={handleNext}
                  disabled={pending}
                  className="h-11 rounded-xl px-6 text-sm font-bold shadow-soft"
                >
                  {pending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <>
                      Continue <ArrowRight className="size-4" />
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
