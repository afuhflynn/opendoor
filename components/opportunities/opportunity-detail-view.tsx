"use client";

import { useMutation, useQuery } from "convex/react";
import { ArrowRight, Clock, ExternalLink, Link2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { DeadlineChip } from "@/components/opportunities/deadline-chip";
import { EligibilityReceipt } from "@/components/opportunities/eligibility-receipt";
import { EligibilityStamp } from "@/components/opportunities/eligibility-stamp";
import { EvidenceDrawer } from "@/components/opportunities/evidence-drawer";
import { SaveButton } from "@/components/opportunities/save-button";
import { SourceBadge } from "@/components/opportunities/source-badge";
import { Button } from "@/components/ui/button";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { formatDateLong } from "@/lib/format";
import { categoryMeta, fundingLabel } from "@/lib/opportunities/category-ui";
import { getDeadlineInfo } from "@/lib/opportunities/deadline";
import { cn } from "@/lib/utils";

export function OpportunityDetailView({
  initialOpportunity,
}: {
  initialOpportunity: Doc<"opportunities">;
}) {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerField, setDrawerField] = useState<string | null>(null);
  const [isStarting, startTransition] = useTransition();
  const createApplication = useMutation(api.applications.create);

  const savedQuery = useQuery(api.saved.getMineForOpportunity, {
    opportunityId: initialOpportunity._id,
  });
  const application = useQuery(api.applications.getMineForOpportunity, {
    opportunityId: initialOpportunity._id,
  });
  const assessment = useQuery(api.eligibility.getForOpportunity, {
    opportunityId: initialOpportunity._id,
  });

  const alreadySaved = Boolean(savedQuery);
  const hasApplication = Boolean(application);
  const applicationId = application?._id ?? null;
  const verdict = assessment?.status ?? null;
  const relevance = assessment?.relevanceScore ?? null;

  const deadlineInfo = useMemo(
    () => getDeadlineInfo(initialOpportunity),
    [initialOpportunity],
  );

  function handleStartApplication() {
    if (hasApplication && applicationId) {
      router.push(`/applications/${applicationId}`);
      return;
    }
    startTransition(async () => {
      try {
        const id = await createApplication({
          opportunityId: initialOpportunity._id,
        });
        toast.success("Application started");
        router.push(`/applications/${id}`);
      } catch {
        toast.error("Could not start application. Sign in and try again.");
      }
    });
  }

  const actionRail = (
    <div className="flex flex-col gap-4">
      <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <div className="mb-4 flex items-center gap-3">
          <EligibilityStamp status={verdict} size="lg" />
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
            Your verdict
          </span>
        </div>
        <div className="space-y-2 text-sm">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
              Relevance
            </span>
            <span className="font-bold text-foreground">
              {relevance === null ? "—%" : `${relevance}%`}
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-muted" aria-hidden="true">
            <div
              className="h-2 rounded-full bg-primary transition-[width]"
              style={{
                width: `${Math.max(0, Math.min(100, relevance ?? 0))}%`,
              }}
            />
          </div>
          <span className="sr-only">
            Relevance score:{" "}
            {relevance === null ? "unknown" : `${relevance} percent`}
          </span>
          <p className="mt-1 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
            {assessment
              ? "Based on your profile and this opportunity's requirements."
              : "Sign in with a completed profile to see your verdict."}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Deadline
        </p>
        <div className="mt-2">
          <DeadlineChip opportunity={initialOpportunity} />
        </div>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          {deadlineInfo.label}
        </p>
        <p className="mt-4 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
          Last verified
        </p>
        <p className="text-sm leading-5">
          {initialOpportunity.lastVerifiedAt
            ? formatDateLong(initialOpportunity.lastVerifiedAt)
            : "Not yet verified"}
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5 shadow-soft">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
          Track this opportunity
        </p>
        <SaveButton
          opportunityId={initialOpportunity._id}
          saved={alreadySaved}
          variant="full"
        />
        <Button
          type="button"
          onClick={handleStartApplication}
          disabled={isStarting}
          className="w-full rounded-xl"
        >
          {isStarting ? (
            <Loader2 className="size-4 animate-spin" />
          ) : hasApplication ? (
            <ArrowRight className="size-4" />
          ) : (
            <Link2 className="size-4" />
          )}
          {hasApplication ? "Open application" : "Start application"}
        </Button>
        <p className="text-xs leading-5 text-muted-foreground">
          Save to keep it on your list. Start an application to track tasks and
          stage.
        </p>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-8 lg:flex-row">
      <main className="min-w-0 flex-1">
        <header className="mb-6 flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <CategoryChip category={initialOpportunity.category} withIcon />
            {initialOpportunity.verificationStatus !== "verified" && (
              <span className="rounded-full bg-potentially-eligible/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-potentially-eligible">
                Verification needed
              </span>
            )}
            {initialOpportunity.isDemo && (
              <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
                Demo record
              </span>
            )}
          </div>
          <h1 className="mt-2 font-display text-[28px] font-bold leading-none tracking-tight text-foreground sm:text-[36px] md:text-[40px]">
            {initialOpportunity.title}
          </h1>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {initialOpportunity.organization}
          </p>
        </header>

        {/* Mobile action rail */}
        <div className="mb-6 lg:hidden">{actionRail}</div>

        <section className="grid gap-4 md:grid-cols-2">
          <DetailSection number="01" title="Overview">
            <p className="max-w-none whitespace-pre-line text-sm leading-7 text-muted-foreground">
              {initialOpportunity.description}
            </p>
          </DetailSection>

          <DetailSection number="02" title="Eligibility">
            <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
              Deterministic assessment against your profile.
            </p>
            <EligibilityReceipt opportunity={initialOpportunity} />
          </DetailSection>

          <DetailSection number="03" title="Funding &amp; benefits">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-3 py-1 text-[11px] font-semibold text-foreground/75">
                {fundingLabel(initialOpportunity.fundingType)}
              </span>
              <p className="text-sm leading-6 text-muted-foreground">
                {initialOpportunity.fundingDetails}
              </p>
              {initialOpportunity.benefits.length > 0 ? (
                <>
                  <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    Benefits
                  </p>
                  <ul className="mt-1 space-y-2 text-sm leading-6 text-muted-foreground">
                    {initialOpportunity.benefits.map((benefit) => (
                      <li key={benefit} className="flex gap-3">
                        <span
                          className="mt-0.5 shrink-0 text-primary"
                          aria-hidden="true"
                        >
                          ▸
                        </span>
                        <span>{benefit}</span>
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          </DetailSection>

          <DetailSection number="04" title="Required documents">
            {initialOpportunity.requiredDocuments.length > 0 ? (
              <ul className="space-y-2 text-sm leading-6 text-muted-foreground">
                {initialOpportunity.requiredDocuments.map((doc) => (
                  <li key={doc} className="flex items-start gap-3">
                    <span
                      className="mt-0.5 shrink-0 text-primary"
                      aria-hidden="true"
                    >
                      ▸
                    </span>
                    <span>{doc}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                No documents stated on the source page.
              </p>
            )}
          </DetailSection>

          <DetailSection number="05" title="Dates &amp; constraints">
            <dl className="space-y-3">
              <DeadlineRow label="Deadline" value={deadlineInfo.label} />
              <DeadlineRow
                label="Type"
                value={
                  initialOpportunity.deadlineType.charAt(0).toUpperCase() +
                  initialOpportunity.deadlineType.slice(1)
                }
              />
              {initialOpportunity.ageMin !== undefined && (
                <DeadlineRow
                  label="Minimum age"
                  value={String(initialOpportunity.ageMin)}
                />
              )}
              {initialOpportunity.ageMax !== undefined && (
                <DeadlineRow
                  label="Maximum age"
                  value={String(initialOpportunity.ageMax)}
                />
              )}
              {initialOpportunity.experienceYearsMin !== undefined && (
                <DeadlineRow
                  label="Minimum experience"
                  value={`${initialOpportunity.experienceYearsMin} year(s)`}
                />
              )}
            </dl>
          </DetailSection>

          <DetailSection number="06" title="How to apply">
            <p className="whitespace-pre-line text-sm leading-7 text-muted-foreground">
              {initialOpportunity.instructions}
            </p>
            <a
              href={initialOpportunity.applicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-primary px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            >
              <ExternalLink className="size-4" aria-hidden="true" />
              Apply on official page
              <span className="sr-only">(opens in new tab)</span>
            </a>
          </DetailSection>

          <DetailSection number="07" title="Source &amp; verification">
            <SourceBadge
              source={{
                url: initialOpportunity.applicationUrl,
                publisherDomain: undefined,
                verificationStatus: initialOpportunity.verificationStatus,
                lastCheckedAt: initialOpportunity.lastVerifiedAt,
              }}
              isDemo={Boolean(initialOpportunity.isDemo)}
            />
            <div className="mt-4">
              <Button
                type="button"
                variant="ghost"
                className="h-auto rounded-lg px-0 text-sm font-semibold text-primary hover:bg-transparent hover:underline"
                onClick={() => {
                  setDrawerField(null);
                  setDrawerOpen(true);
                }}
              >
                <Clock className="size-4" aria-hidden="true" />
                Open evidence drawer
              </Button>
            </div>
          </DetailSection>
        </section>
      </main>

      <aside className="hidden lg:sticky lg:top-5 lg:flex lg:w-[300px] lg:flex-col">
        {actionRail}
      </aside>

      <EvidenceDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        field={drawerField}
        onFieldChange={setDrawerField}
        opportunity={initialOpportunity}
      />
    </div>
  );
}

function DetailSection({
  number,
  title,
  children,
}: {
  number: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="mb-3 flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-full bg-accent text-[11px] font-bold text-foreground/90">
          {number}
        </span>
        <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
          {title}
        </h2>
      </div>
      <div>{children}</div>
    </section>
  );
}

function DeadlineRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-dashed border-border/40 pb-2 last:border-0">
      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
        {label}
      </span>
      <span className="text-sm font-medium text-foreground">{value}</span>
    </div>
  );
}

function CategoryChip(props: { category?: string | null; withIcon?: boolean }) {
  const meta = categoryMeta(props.category);
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em]",
        meta.chip,
      )}
    >
      {props.withIcon ? <Icon className="size-3" aria-hidden /> : null}
      {meta.label}
    </span>
  );
}
