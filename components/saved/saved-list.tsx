"use client";

import { useMutation, useQuery } from "convex/react";
import { Bell, BellOff, Bookmark, NotebookPen, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useShellActions } from "@/components/app-shell/shell-context";
import { DeadlineChip } from "@/components/opportunities/deadline-chip";
import { EligibilityStamp } from "@/components/opportunities/eligibility-stamp";
import { EmptyState } from "@/components/shared/state-views";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";

type SavedRow = {
  saved: Doc<"savedOpportunities">;
  opportunity: Doc<"opportunities">;
};

export function SavedList() {
  const rows = useQuery(api.saved.listMine);
  const assessments = useQuery(api.eligibility.listMine, { limit: 100 });
  const applications = useQuery(api.applications.listMine);
  const toggle = useMutation(api.saved.toggle);
  const setWatch = useMutation(api.saved.setWatch);
  const updateNote = useMutation(api.saved.updateNote);
  const createApplication = useMutation(api.applications.create);
  const { openSubmit } = useShellActions();

  const [noteTarget, setNoteTarget] = useState<Id<"opportunities"> | null>(
    null,
  );
  const [noteDraft, setNoteDraft] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const assessmentMap = useMemo(
    () =>
      new Map(
        (assessments ?? []).map((row) => [
          row.assessment.opportunityId,
          row.assessment.status,
        ]),
      ),
    [assessments],
  );

  const applicationMap = useMemo(
    () =>
      new Map(
        (applications ?? []).map((row) => [
          row.application.opportunityId,
          row.application,
        ]),
      ),
    [applications],
  );

  if (rows === undefined) {
    return (
      <div className="space-y-3">
        {["s1", "s2", "s3", "s4"].map((key) => (
          <div
            key={key}
            className="h-28 animate-pulse rounded-2xl bg-card/70"
          />
        ))}
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Bookmark}
        title="Nothing saved yet"
        body="Browse the opportunity index and bookmark the doors you want to come back to. Saved items can be watched for source changes and turned into applications."
        action={
          <div className="flex flex-wrap justify-center gap-2.5">
            <Link
              href="/opportunities"
              className="inline-flex h-11 items-center rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-soft transition-opacity hover:opacity-90"
            >
              Browse opportunities
            </Link>
            <Button
              variant="outline"
              className="h-11 rounded-xl"
              onClick={openSubmit}
            >
              Submit a URL
            </Button>
          </div>
        }
      />
    );
  }

  const _noteRow = noteTarget
    ? rows.find((row) => row.saved.opportunityId === noteTarget)
    : null;

  return (
    <div className="space-y-3">
      {rows.map(({ saved, opportunity }: SavedRow) => {
        const application = applicationMap.get(opportunity._id);
        const verdict = assessmentMap.get(opportunity._id);
        const busy = busyId === saved._id;
        return (
          <article
            key={saved._id}
            className="group relative flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 shadow-soft transition-colors hover:border-primary/25 sm:flex-row sm:items-center sm:p-5"
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                  {opportunity.organization}
                </span>
                <EligibilityStamp status={verdict ?? null} size="sm" />
              </div>
              <Link
                href={`/opportunities/${opportunity.slug}`}
                className="mt-1 block truncate font-display text-lg font-bold tracking-tight text-foreground transition-colors hover:text-primary"
              >
                {opportunity.title}
              </Link>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <DeadlineChip opportunity={opportunity} />
                {saved.watchEnabled ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-eligible/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-eligible">
                    <Bell className="size-3" /> Watching · {saved.watchCadence}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    <BellOff className="size-3" /> Not watching
                  </span>
                )}
                {saved.note ? (
                  <span className="inline-flex max-w-[280px] items-center gap-1 truncate text-xs text-muted-foreground">
                    <NotebookPen className="size-3 shrink-0" /> {saved.note}
                  </span>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                className="rounded-lg"
                onClick={() => {
                  setNoteTarget(opportunity._id);
                  setNoteDraft(saved.note ?? "");
                }}
              >
                <NotebookPen className="size-3.5" /> Note
              </Button>
              <Button
                variant={saved.watchEnabled ? "secondary" : "outline"}
                size="sm"
                className="rounded-lg"
                disabled={busy}
                onClick={async () => {
                  setBusyId(saved._id);
                  await setWatch({
                    opportunityId: opportunity._id,
                    watchEnabled: !saved.watchEnabled,
                    watchCadence: saved.watchCadence,
                  }).catch(() => {});
                  setBusyId(null);
                }}
              >
                {saved.watchEnabled ? (
                  <>
                    <BellOff className="size-3.5" /> Unwatch
                  </>
                ) : (
                  <>
                    <Bell className="size-3.5" /> Watch
                  </>
                )}
              </Button>
              {application ? (
                <Link
                  href={`/applications/${application._id}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                >
                  Application
                </Link>
              ) : (
                <Button
                  size="sm"
                  className="rounded-lg"
                  disabled={busy}
                  onClick={async () => {
                    setBusyId(saved._id);
                    await createApplication({
                      opportunityId: opportunity._id,
                    }).catch(() => {});
                    setBusyId(null);
                  }}
                >
                  Start application
                </Button>
              )}
              <button
                type="button"
                aria-label="Remove from saved"
                className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-not-eligible/10 hover:text-not-eligible"
                onClick={async () => {
                  setBusyId(saved._id);
                  await toggle({ opportunityId: opportunity._id }).catch(
                    () => {},
                  );
                  setBusyId(null);
                }}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </article>
        );
      })}

      <Dialog
        open={Boolean(noteTarget)}
        onOpenChange={(open) => {
          if (!open) setNoteTarget(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-xl font-bold">
              Note to self
            </DialogTitle>
            <DialogDescription>
              Saved privately against this opportunity.
            </DialogDescription>
          </DialogHeader>
          <Textarea
            value={noteDraft}
            onChange={(event) => setNoteDraft(event.target.value)}
            placeholder="e.g. Check essay prompts and referees early."
            className="min-h-[120px]"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setNoteTarget(null)}>
              Cancel
            </Button>
            <Button
              onClick={async () => {
                if (!noteTarget) return;
                await updateNote({
                  opportunityId: noteTarget,
                  note: noteDraft,
                }).catch(() => {});
                setNoteTarget(null);
              }}
            >
              Save note
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
