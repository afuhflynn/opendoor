"use client";

import { useQuery } from "convex/react";
import {
  ArrowRight,
  BadgeCheck,
  Bell,
  Bookmark,
  CheckCircle2,
  Compass,
  FileSearch,
  ShieldCheck,
  Sparkles,
  Target,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { OnboardingIllustration } from "@/components/onboarding/v2/illustrations";
import { DeadlineChip } from "@/components/opportunities/deadline-chip";
import { EligibilityStamp } from "@/components/opportunities/eligibility-stamp";
import { buttonVariants } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import { categoryMeta } from "@/lib/opportunities/category-ui";
import { cn } from "@/lib/utils";

const CATEGORY_LINKS = [
  "scholarship",
  "fellowship",
  "grant",
  "internship",
  "hackathon",
  "competition",
  "accelerator",
  "conference",
];

export function LandingView() {
  const reduce = useReducedMotion();
  const opportunities = useQuery(api.opportunities.list, { limit: 6 });
  const count = useQuery(api.opportunities.countPublished, {});

  const reveal = (delay = 0) => ({
    initial: reduce ? false : { opacity: 0, y: 26 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-80px" },
    transition: { duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] as const },
  });

  return (
    <div className="paper-grain min-h-screen overflow-x-clip bg-background">
      <MarketingHeader />

      {/* ---------------- HERO ---------------- */}
      <section className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-5 pt-12 pb-16 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:pt-20 lg:pb-24">
        <div className="space-y-7">
          <motion.div
            initial={reduce ? false : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex items-center gap-2 rounded-full border border-border bg-card/80 px-3.5 py-1.5 text-xs font-semibold text-muted-foreground shadow-soft backdrop-blur"
          >
            <Sparkles className="size-3.5 text-primary" />
            Opportunity intelligence for African students & builders
          </motion.div>

          <motion.h1
            initial={reduce ? false : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.7,
              delay: 0.08,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="font-display text-[2.6rem] leading-[1.02] font-bold tracking-tight text-balance sm:text-6xl lg:text-[4.4rem]"
          >
            Find the doors that are{" "}
            <span className="relative whitespace-nowrap text-primary">
              actually open
            </span>{" "}
            to you.
          </motion.h1>

          <motion.p
            initial={reduce ? false : { opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.6,
              delay: 0.18,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="max-w-xl text-lg leading-8 text-muted-foreground"
          >
            OpenDoor discovers real scholarships, fellowships, grants and roles,
            explains your eligibility with evidence from the official source,
            and helps you act before the deadline.
          </motion.p>

          <motion.div
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.6,
              delay: 0.28,
              ease: [0.22, 1, 0.36, 1],
            }}
            className="flex flex-wrap items-center gap-3"
          >
            <Link
              href="/sign-up"
              className={cn(
                buttonVariants({ size: "lg" }),
                "h-13 rounded-2xl px-7 py-3.5 text-base font-bold shadow-float transition-transform hover:-translate-y-0.5",
              )}
            >
              Build your profile <ArrowRight className="size-5" />
            </Link>
            <Link
              href="/opportunities"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "h-13 rounded-2xl border-border bg-card/80 px-7 py-3.5 text-base font-bold backdrop-blur transition-transform hover:-translate-y-0.5",
              )}
            >
              <Compass className="size-5" /> Browse opportunities
            </Link>
          </motion.div>

          <motion.div
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-sm text-muted-foreground"
          >
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-4 text-eligible" /> Evidence-backed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Target className="size-4 text-primary" /> Deterministic
              eligibility
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Bell className="size-4 text-potentially-eligible" /> Deadline
              reminders
            </span>
          </motion.div>
        </div>

        {/* Hero visual */}
        <motion.div
          initial={reduce ? false : { opacity: 0, scale: 0.96, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="relative"
        >
          <div className="relative overflow-hidden rounded-[2rem] border border-border bg-gradient-to-br from-card via-card to-primary/[0.06] p-6 shadow-float">
            <OnboardingIllustration
              name="door"
              className="mx-auto w-full max-w-md"
            />
            {/* floating receipt */}
            <motion.div
              animate={reduce ? undefined : { y: [0, -10, 0] }}
              transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
              className="absolute top-5 left-2 w-52 rounded-2xl border border-border bg-card/95 p-3.5 shadow-float backdrop-blur sm:left-4"
            >
              <div className="flex items-center justify-between">
                <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                  Eligibility
                </p>
                <EligibilityStamp status="eligible" size="sm" />
              </div>
              <p className="mt-1.5 text-sm font-bold leading-tight">
                HFG Fellowship 2027
              </p>
              <div className="mt-2 space-y-1">
                <ReceiptLine label="Cameroon accepted" ok />
                <ReceiptLine label="Undergraduate meets" ok />
                <ReceiptLine label="Experience — verify" warn />
              </div>
            </motion.div>
            {/* floating deadline */}
            <motion.div
              animate={reduce ? undefined : { y: [0, 9, 0] }}
              transition={{
                duration: 6,
                repeat: Infinity,
                ease: "easeInOut",
                delay: 0.6,
              }}
              className="absolute right-2 bottom-6 rounded-2xl border border-border bg-card/95 px-3.5 py-2.5 shadow-float backdrop-blur sm:right-4"
            >
              <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                Closes in
              </p>
              <p className="font-display text-xl font-bold text-primary">
                12 days
              </p>
            </motion.div>
          </div>
        </motion.div>
      </section>

      {/* ---------------- TRUST STRIP ---------------- */}
      <section className="border-y border-border/70 bg-card/50">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-5 py-5 text-center sm:px-8">
          <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-muted-foreground">
            One index for
          </p>
          {[
            "Scholarships",
            "Fellowships",
            "Grants",
            "Internships",
            "Hackathons",
            "Competitions",
            "Accelerators",
          ].map((item) => (
            <span
              key={item}
              className="text-sm font-semibold text-foreground/70"
            >
              {item}
            </span>
          ))}
        </div>
      </section>

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section
        id="how-it-works"
        className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 lg:py-28"
      >
        <SectionHeading
          eyebrow="How OpenDoor works"
          title="From a scattered link to a clear next step."
          body="Three moves, each grounded in the official source — never an AI guess about a deadline or requirement."
        />
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {[
            {
              n: "01",
              icon: Compass,
              illo: "compass" as const,
              title: "Discover",
              body: "Browse a curated index or paste any public opportunity URL. OpenDoor reads the page and extracts dates, funding and requirements with verbatim evidence.",
            },
            {
              n: "02",
              icon: ShieldCheck,
              illo: "review" as const,
              title: "Understand",
              body: "A deterministic engine checks your nationality, education, age and experience — returning Eligible, Potentially eligible or Not eligible, with per-criterion reasons.",
            },
            {
              n: "03",
              icon: Target,
              illo: "sunrise" as const,
              title: "Act",
              body: "Save, watch the source for changes, turn it into an application with tasks, and get deadline reminders before the door closes.",
            },
          ].map((step, i) => (
            <motion.article
              key={step.n}
              {...reveal(i * 0.12)}
              className="group relative flex flex-col overflow-hidden rounded-3xl border border-border bg-card p-6 shadow-soft transition-all duration-300 hover:-translate-y-1.5 hover:border-primary/30 hover:shadow-float"
            >
              <div className="mb-4 flex items-center justify-between">
                <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  <step.icon className="size-6" />
                </span>
                <span className="font-display text-5xl font-bold text-border transition-colors group-hover:text-primary/25">
                  {step.n}
                </span>
              </div>
              <OnboardingIllustration
                name={step.illo}
                className="mb-4 h-28 w-full"
              />
              <h3 className="font-display text-2xl font-bold tracking-tight">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-7 text-muted-foreground">
                {step.body}
              </p>
            </motion.article>
          ))}
        </div>
      </section>

      {/* ---------------- LIVE OPPORTUNITIES ---------------- */}
      <section className="border-y border-border/70 bg-card/40">
        <div className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 lg:py-24">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <SectionHeading
              eyebrow="Live index"
              title="Doors open right now."
              body={
                count !== undefined
                  ? `${count} published opportunities — seeded and verified from real public sources.`
                  : "Loading the index…"
              }
              align="left"
            />
            <Link
              href="/opportunities"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-card px-5 text-sm font-bold shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/40"
            >
              View all <ArrowRight className="size-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {opportunities === undefined
              ? ["l1", "l2", "l3", "l4", "l5", "l6"].map((key) => (
                  <div
                    key={key}
                    className="h-44 animate-pulse rounded-3xl bg-card/80"
                  />
                ))
              : opportunities.map((opp, i) => {
                  const meta = categoryMeta(opp.category);
                  return (
                    <motion.div key={opp._id} {...reveal((i % 3) * 0.08)}>
                      <Link
                        href={`/opportunities/${opp.slug}`}
                        className="group flex h-full flex-col rounded-3xl border border-border bg-card p-5 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:border-primary/30 hover:shadow-float"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider",
                              meta.chip,
                            )}
                          >
                            <meta.icon className="size-3" /> {meta.label}
                          </span>
                          <DeadlineChip opportunity={opp} />
                        </div>
                        <h3 className="mt-3 line-clamp-2 font-display text-lg font-bold leading-snug tracking-tight transition-colors group-hover:text-primary">
                          {opp.title}
                        </h3>
                        <p className="mt-1 truncate text-xs font-semibold text-muted-foreground">
                          {opp.organization}
                        </p>
                        <div className="mt-auto flex items-center justify-between pt-4">
                          <span className="text-xs font-medium text-muted-foreground">
                            {opp.fundingType.replace(/_/g, " ")}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-primary opacity-0 transition-opacity group-hover:opacity-100">
                            Open <ArrowRight className="size-3.5" />
                          </span>
                        </div>
                      </Link>
                    </motion.div>
                  );
                })}
          </div>
        </div>
      </section>

      {/* ---------------- ELIGIBILITY RECEIPT ---------------- */}
      <section
        id="eligibility"
        className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 lg:py-28"
      >
        <div className="grid items-center gap-12 lg:grid-cols-2">
          <SectionHeading
            eyebrow="Evidence-first eligibility"
            title="Not a black-box score. A receipt."
            body="Every verdict shows the requirement, what your profile says, the result, and the verbatim quote from the official page — with a link back to the source and a verification timestamp."
            align="left"
          >
            <ul className="mt-7 space-y-3.5">
              {[
                {
                  icon: CheckCircle2,
                  text: "Hard criteria evaluated deterministically — AI never invents a deadline.",
                },
                {
                  icon: FileSearch,
                  text: "Missing information becomes “potentially eligible”, never a false pass.",
                },
                {
                  icon: BadgeCheck,
                  text: "Every claim traces to a source URL, evidence quote and check time.",
                },
                {
                  icon: Bookmark,
                  text: "Save, watch for source changes, and move straight into an application.",
                },
              ].map((item) => (
                <li key={item.text} className="flex items-start gap-3">
                  <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-eligible/10 text-eligible">
                    <item.icon className="size-4" />
                  </span>
                  <span className="text-sm leading-6 text-foreground/85">
                    {item.text}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-8">
              <Link
                href="/sign-up"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-13 rounded-2xl px-7 py-3.5 text-base font-bold shadow-float",
                )}
              >
                Get your receipt <ArrowRight className="size-5" />
              </Link>
            </div>
          </SectionHeading>

          <motion.div {...reveal(0.1)} className="relative">
            <div className="rounded-[2rem] border border-border bg-card p-6 shadow-float sm:p-8">
              <div className="flex items-center justify-between border-b border-border pb-4">
                <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  Eligibility receipt
                </p>
                <EligibilityStamp status="potentially_eligible" size="md" />
              </div>
              <div className="divide-y divide-border/70">
                <ReceiptRow
                  label="Nationality"
                  value="Cameroon accepted"
                  result="pass"
                  quote="“Open to nationals of African countries…”"
                />
                <ReceiptRow
                  label="Education"
                  value="Undergraduate meets"
                  result="pass"
                  quote="“Enrolled in a bachelor’s programme…”"
                />
                <ReceiptRow
                  label="Experience"
                  value="2 years required — not stated"
                  result="unknown"
                  quote="“Minimum two years of relevant experience.”"
                />
                <ReceiptRow
                  label="Age"
                  value="25 or under at deadline"
                  result="pass"
                  quote="“Applicants must be 25 or younger…”"
                />
              </div>
              <div className="mt-4 flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2.5 text-[11px] text-muted-foreground">
                <ShieldCheck className="size-4 shrink-0 text-eligible" />
                Source: official programme page · Last verified 2 days ago
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ---------------- CATEGORIES ---------------- */}
      <section className="border-t border-border/70 bg-card/40">
        <div className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8">
          <SectionHeading
            eyebrow="Explore by category"
            title="Whatever door you’re looking for."
            body="Jump straight into a filtered index."
          />
          <div className="mt-10 flex flex-wrap justify-center gap-2.5">
            {CATEGORY_LINKS.map((cat) => {
              const meta = categoryMeta(cat);
              return (
                <Link
                  key={cat}
                  href={`/opportunities?cat=${cat}`}
                  className={cn(
                    "group inline-flex items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm font-bold shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-float",
                  )}
                >
                  <span
                    className={cn(
                      "grid size-7 place-items-center rounded-lg",
                      meta.chip,
                    )}
                  >
                    <meta.icon className="size-4" />
                  </span>
                  {meta.label}
                  <ArrowRight className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------- FINAL CTA ---------------- */}
      <section className="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 lg:py-28">
        <motion.div
          {...reveal(0)}
          className="relative overflow-hidden rounded-[2.5rem] border border-primary/20 bg-gradient-to-br from-secondary via-[#243a55] to-primary/80 px-6 py-16 text-center shadow-float sm:px-12"
        >
          <div className="pointer-events-none absolute -top-16 -right-10 opacity-25">
            <OnboardingIllustration name="sunrise" className="h-72 w-96" />
          </div>
          <div className="relative mx-auto max-w-2xl space-y-6">
            <h2 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
              Stop searching. Start applying.
            </h2>
            <p className="mx-auto max-w-xl text-lg leading-8 text-white/80">
              Build your profile in minutes and get your first match drop in 24
              hours — with eligibility receipts and deadline tracking.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Link
                href="/sign-up"
                className="inline-flex h-13 items-center gap-2 rounded-2xl bg-white px-8 py-3.5 text-base font-bold text-secondary shadow-float transition-transform hover:-translate-y-0.5"
              >
                Create free account <ArrowRight className="size-5" />
              </Link>
              <Link
                href="/opportunities"
                className="inline-flex h-13 items-center gap-2 rounded-2xl border border-white/30 bg-white/10 px-8 py-3.5 text-base font-bold text-white backdrop-blur transition-colors hover:bg-white/20"
              >
                Explore the index
              </Link>
            </div>
          </div>
        </motion.div>
      </section>

      <MarketingFooter />
    </div>
  );
}

/* ---------------- pieces ---------------- */

function MarketingHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <Link
          href="/"
          className="flex items-center gap-2.5"
          aria-label="OpenDoor home"
        >
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-soft">
            <DoorGlyph />
          </span>
          <span className="font-display text-xl font-bold tracking-tight">
            OpenDoor
          </span>
        </Link>
        <nav className="hidden items-center gap-7 text-sm font-semibold text-muted-foreground md:flex">
          <Link
            href="/opportunities"
            className="transition-colors hover:text-foreground"
          >
            Opportunities
          </Link>
          <Link
            href="/#how-it-works"
            className="transition-colors hover:text-foreground"
          >
            How it works
          </Link>
          <Link
            href="/#eligibility"
            className="transition-colors hover:text-foreground"
          >
            Eligibility
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/sign-in"
            className="hidden rounded-xl px-3.5 py-2 text-sm font-bold text-muted-foreground transition-colors hover:text-foreground sm:inline-flex"
          >
            Sign in
          </Link>
          <Link
            href="/sign-up"
            className={cn(
              buttonVariants({ size: "sm" }),
              "h-10 rounded-xl px-5 text-sm font-bold shadow-soft",
            )}
          >
            Get started
          </Link>
        </div>
      </div>
    </header>
  );
}

function MarketingFooter() {
  const columns = [
    {
      title: "Product",
      links: [
        { label: "Opportunities", href: "/opportunities" },
        { label: "Saved", href: "/saved" },
        { label: "Applications", href: "/applications" },
        { label: "Watch", href: "/watch" },
      ],
    },
    {
      title: "Account",
      links: [
        { label: "Sign in", href: "/sign-in" },
        { label: "Create account", href: "/sign-up" },
        { label: "Your profile", href: "/profile" },
        { label: "Notifications", href: "/settings/notifications" },
      ],
    },
    {
      title: "OpenDoor",
      links: [
        { label: "How it works", href: "/#how-it-works" },
        { label: "Eligibility engine", href: "/#eligibility" },
        { label: "Review queue", href: "/review" },
      ],
    },
  ];
  return (
    <footer className="border-t border-border bg-card/60">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
              <DoorGlyph />
            </span>
            <span className="font-display text-xl font-bold">OpenDoor</span>
          </div>
          <p className="max-w-xs text-sm leading-6 text-muted-foreground">
            Opportunity research and application intelligence for African
            students, graduates and builders. Find the doors that are actually
            open — and walk through them.
          </p>
        </div>
        {columns.map((col) => (
          <div key={col.title} className="space-y-3">
            <p className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              {col.title}
            </p>
            <ul className="space-y-2">
              {col.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-sm font-medium text-foreground/75 transition-colors hover:text-primary"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-border/70">
        <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-2 px-5 py-5 text-xs text-muted-foreground sm:flex-row sm:px-8">
          <p>
            © {new Date().getFullYear()} OpenDoor · Convex Build Break Week 3
          </p>
          <p>
            Evidence-backed · Deterministic eligibility · No invented deadlines
          </p>
        </div>
      </div>
    </footer>
  );
}

function SectionHeading({
  eyebrow,
  title,
  body,
  align = "center",
  children,
}: {
  eyebrow: string;
  title: string;
  body?: string;
  align?: "center" | "left";
  children?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "max-w-2xl",
        align === "center" ? "mx-auto text-center" : "text-left",
      )}
    >
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.24em] text-primary">
        {eyebrow}
      </p>
      <h2 className="mt-3 font-display text-3xl font-bold tracking-tight sm:text-[2.6rem] sm:leading-[1.08]">
        {title}
      </h2>
      {body ? (
        <p className="mt-3 text-base leading-7 text-muted-foreground">{body}</p>
      ) : null}
      {children}
    </div>
  );
}

function ReceiptLine({
  label,
  ok,
  warn,
}: {
  label: string;
  ok?: boolean;
  warn?: boolean;
}) {
  return (
    <div className="flex items-center gap-1.5 text-[11px]">
      {ok ? (
        <CheckCircle2 className="size-3.5 shrink-0 text-eligible" />
      ) : warn ? (
        <span className="size-3.5 shrink-0 rounded-full border-2 border-potentially-eligible" />
      ) : null}
      <span
        className={cn(
          "font-medium",
          warn ? "text-potentially-eligible" : "text-foreground/80",
        )}
      >
        {label}
      </span>
    </div>
  );
}

function ReceiptRow({
  label,
  value,
  result,
  quote,
}: {
  label: string;
  value: string;
  result: "pass" | "unknown" | "fail";
  quote: string;
}) {
  return (
    <div className="py-3.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
          {label}
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold",
            result === "pass" && "bg-eligible/10 text-eligible",
            result === "unknown" &&
              "bg-potentially-eligible/10 text-potentially-eligible",
            result === "fail" && "bg-not-eligible/10 text-not-eligible",
          )}
        >
          {result === "pass" ? <CheckCircle2 className="size-3" /> : null}
          {value}
        </span>
      </div>
      <p className="mt-1.5 text-xs leading-5 text-muted-foreground italic">
        {quote}
      </p>
    </div>
  );
}

function DoorGlyph() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className="size-5"
      aria-hidden="true"
      focusable="false"
    >
      <title>OpenDoor</title>
      <path
        d="M4 21h16"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M6.5 21V10.5a5.5 5.5 0 0 1 11 0V21"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M10 21v-7.5a2 2 0 0 1 4 0V21"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
