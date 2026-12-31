"use client";

import { useMutation, useQuery } from "convex/react";
import { ChevronRight, Clock, Link2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { DeadlineChip } from "@/components/opportunities/deadline-chip";
import { EligibilityReceipt } from "@/components/opportunities/eligibility-receipt";
import { EligibilityStamp } from "@/components/opportunities/eligibility-stamp";
import { EvidenceDrawer } from "@/components/opportunities/evidence-drawer";
import { SaveButton } from "@/components/opportunities/save-button";
import { SourceBadge } from "@/components/opportunities/source-badge";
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
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerField, setDrawerField] = useState<string | null>(null);
  const pendingCreate = useMutation(api.applications.create);
  const savedQuery = useQuery(api.saved.getMineForOpportunity, {
    opportunityId: initialOpportunity._id,
  });
  const application = useQuery(api.applications.getMineForOpportunity, {
    opportunityId: initialOpportunity._id,
  });

  const alreadySaved = Boolean(savedQuery);
  const hasApplication = Boolean(application);
  const applicationId = application?._id ?? null;

  const deadlineInfo = useMemo(
    () => getDeadlineInfo(initialOpportunity),
    [
      initialOpportunity.deadlineAt,
      initialOpportunity.deadlineType,
      initialOpportunity.status,
      initialOpportunity,
    ],
  );

  async function startApplication() {
    if (hasApplication) return;
    await pendingCreate({ opportunityId: initialOpportunity._id }).catch(() => {
      // errors are handled by toast inside mutations where possible
    });
  }

  return (
    <div className="flex flex-col lg:flex-row gap-8">
      {/* Main: numbered sections */}
      <main className="flex-1 min-w-0">
        <header className="mb-6 flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <CategoryChip category={initialOpportunity.category} withIcon />
            {initialOpportunity.verificationStatus !== "verified" && (
              <span className="rounded-full bg-potentially-eligible/10 px-2 py-0.5 text-[10px] font-bold text-potentially-eligible uppercase tracking-[0.18em]">
                Verification needed
              </span>
            )}
          </div>
          <h1 className="mt-2 font-display text-[28px] leading-none font-bold tracking-tight text-foreground sm:text-[36px] md:text-[40px]">
            {initialOpportunity.title}
          </h1>
          <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            {initialOpportunity.organization}
          </p>
        </header>

        <section className="grid gap-4 md:grid-cols-2">
          <DetailSection number="01" title="Overview">
            <div className="prose prose-sm max-w-none text-muted-foreground leading-7">
              {initialOpportunity.description}
            </div>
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
              <p className="leading-6">{initialOpportunity.fundingDetails}</p>
              {initialOpportunity.benefits.length > 0 ? (
                <>
                  <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    Benefits
                  </p>
                  <ul className="mt-1 space-y-2 text-sm leading-6">
                    {initialOpportunity.benefits.map((benefit) => (
                      <li key={benefit} className="flex gap-3 pl-6">
                        <span className="size-4 shrink-0 mt-0.5 text-primary">
                          <span aria-hidden>▸</span>
                        </span>
                        {benefit}
                      </li>
                    ))}
                  </ul>
                </>
              ) : null}
            </div>
          </DetailSection>

          <DetailSection number="04" title="Required documents">
            <ul className="space-y-2">
              {initialOpportunity.requiredDocuments.map((doc) => (
                <li key={doc} className="flex items-start gap-3 pl-6">
                  <span className="mt-0.5 size-4 shrink-0 text-primary">
                    <span aria-hidden>▸</span>
                  </span>
                  <p className="leading-6">{doc}</p>
                </li>
              ))}
              {initialOpportunity.requiredDocuments.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No documents stated on the source page.
                </p>
              )}
            </ul>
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
              {initialOpportunity.ageMin && (
                <DeadlineRow
                  label="Minimum age"
                  value={String(initialOpportunity.ageMin)}
                />
              )}
              {initialOpportunity.ageMax && (
                <DeadlineRow
                  label="Maximum age"
                  value={String(initialOpportunity.ageMax)}
                />
              )}
            </dl>
          </DetailSection>

          <DetailSection number="06" title="How to apply">
            <div className="prose prose-sm max-w-none text-muted-foreground leading-7">
              {initialOpportunity.instructions}
            </div>
            <a
              href={initialOpportunity.applicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 mt-4 rounded-lg border border-primary px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/5 hover:text-primary"
            >
              <Link2 className="size-4" /> Apply on official page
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
            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setDrawerField("all");
                  setDrawerOpen(true);
                }}
                className="text-sm font-semibold text-primary hover:underline"
              >
                Open evidence drawer
              </button>
            </div>
          </DetailSection>
        </section>
      </main>

      {/* Sticky right rail */}
      <aside className="hidden lg:flex lg:w-[300px] flex-col gap-4 lg:sticky lg:top-5">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center gap-3 mb-4">
            <EligibilityStamp status={null} size="lg" />
            <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
              Your verdict
            </span>
          </div>
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                Relevance
              </span>
              <span className="font-bold text-foreground">—%</span>
            </div>
            <div className="w-full bg-muted rounded-full h-2">
              <div className="bg-primary h-2 rounded-full w-1/2" />
            </div>
            <p className="mt-1 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
              Relevance scoring depends on a completed profile.
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Deadline
          </p>
          <DeadlineChip opportunity={initialOpportunity} />
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {deadlineInfo.label}
          </p>
          <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
            Last verified
          </p>
          <p className="text-sm leading-5">
            {initialOpportunity.lastVerifiedAt
              ? formatDateLong(initialOpportunity.lastVerifiedAt)
              : "Not yet verified"}
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft flex flex-col gap-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Track this opportunity
          </p>
          <SaveButton
            opportunityId={initialOpportunity._id}
            saved={alreadySaved}
            variant="full"
          />
          <div className="pt-2 border-t border-border/40">
            <button
              type="button"
              disabled={!alreadySaved}
              className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground disabled:opacity-50 hover:bg-muted transition-colors"
              onClick={() => setDrawerOpen(true)}
            >
              <Clock className="size-4" />
              Enable watch
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft flex flex-col gap-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
            Start application
          </p>
          <button
            type="button"
            disabled={hasApplication}
            onClick={startApplication}
            className={cn(
              "w-full flex items-center justify-center gap-2 rounded-xl border border-primary bg-primary text-primary-foreground px-4 py-3 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed hover:bg-primary/90",
            )}
          >
            {hasApplication ? (
              <>
                <ChevronRight className="size-4" />
                Open application
              </>
            ) : (
              <>
                <Link2 className="size-4" />
                Start application
              </>
            )}
          </button>
          {hasApplication && applicationId && (
            <Link
              href={`/applications/${applicationId}`}
              className="w-full text-center rounded-xl border border-border bg-card p-3 text-sm font-medium text-muted-foreground hover:bg-accent transition-colors"
            >
              View application
            </Link>
          )}
        </div>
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
      <div className="flex items-center gap-2 mb-3">
        <span className="grid size-8 place-items-center rounded-full bg-accent text-[11px] font-bold text-foreground/90">
          {number}
        </span>
        <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
          {title}
        </h2>
      </div>
      <div className="prose prose-sm max-w-none">{children}</div>
    </section>
  );
}

function DeadlineRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-dashed border-border/40 pb-2 last:border-0">
      <div className="flex items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
          {label}
        </span>
      </div>
      <span className="font-medium text-foreground">{value}</span>
    </div>
  );
}

function CategoryChip(props: { category?: string | null; withIcon?: boolean }) {
  const meta = categoryMeta(props.category);
  const Icon = meta.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold tracking-[0.08em] uppercase",
        meta.chip,
      )}
    >
      {props.withIcon ? <Icon className="size-3" aria-hidden /> : null}
      {meta.label}
    </span>
  );
}
