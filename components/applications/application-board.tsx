"use client";

import { useMutation, useQuery } from "convex/react";
import { List, MoreHorizontal, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useShellActions } from "@/components/app-shell/shell-context";
import { DeadlineChip } from "@/components/opportunities/deadline-chip";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  APPLICATION_STAGES,
  isTerminalStage,
  stageMeta,
} from "@/lib/applications/stages";
import { formatDateShort } from "@/lib/format";
import { cn } from "@/lib/utils";
import { TaskDialog } from "./task-dialog";

interface AppRow {
  application: Doc<"applications">;
  opportunity: Doc<"opportunities"> | null;
}

export function ApplicationBoard() {
  const rows = useQuery(api.applications.listMine);
  const tasks = useQuery(api.applications.listTasksMine);
  const remove = useMutation(api.applications.remove);
  const updateStage = useMutation(api.applications.updateStage);
  const { openSubmit } = useShellActions();
  const [taskAppId, setTaskAppId] = useState<Id<"applications"> | null>(null);

  const byStage = useMemo(() => {
    const grouped: Record<string, AppRow[]> = {};
    APPLICATION_STAGES.forEach((s) => {
      grouped[s] = [];
    });
    (rows ?? []).forEach((row) => {
      grouped[row.application.stage].push(row);
    });
    return grouped;
  }, [rows]);

  const taskMap = useMemo(() => {
    const map: Record<string, { total: number; done: number }> = {};
    (tasks ?? []).forEach(
      (t: {
        applicationId: Id<"applications">;
        completedAt?: number | null;
      }) => {
        const bucket = map[t.applicationId] ?? { total: 0, done: 0 };
        bucket.total += 1;
        if (t.completedAt) bucket.done += 1;
        map[t.applicationId] = bucket;
      },
    );
    return map;
  }, [tasks]);

  async function handleRemove(applicationId: Id<"applications">) {
    if (!window.confirm("Remove this application?")) return;
    await remove({ applicationId }).catch(() => {});
  }

  async function handleStageChange(
    applicationId: Id<"applications">,
    stage: (typeof APPLICATION_STAGES)[number],
  ) {
    await updateStage({ applicationId, stage }).catch(() => {});
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-[20px] font-bold tracking-tight text-foreground">
          Application pipeline
        </h2>
        <Button onClick={openSubmit} className="rounded-xl">
          <Plus className="size-4" />
          Add application
        </Button>
      </div>

      {rows === undefined ? (
        <div className="h-64 flex items-center justify-center rounded-2xl border border-dashed border-border bg-card/50">
          <span className="text-sm text-muted-foreground">
            Loading pipeline…
          </span>
        </div>
      ) : rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card/50 p-16 text-center">
          <span className="grid size-16 place-items-center rounded-full bg-muted text-muted-foreground mb-4">
            <Plus className="size-8" />
          </span>
          <h3 className="font-display text-lg font-bold tracking-tight">
            No applications yet
          </h3>
          <p className="text-sm leading-6 text-muted-foreground">
            Save an opportunity and start an application to track it here.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-5">
          {APPLICATION_STAGES.map((stage) => (
            <StageColumn
              key={stage}
              stage={stage}
              rows={byStage[stage] ?? []}
              taskMap={taskMap}
              meta={stageMeta(stage)}
              onSetTaskApp={setTaskAppId}
              onRemove={handleRemove}
              onStageChange={handleStageChange}
            />
          ))}
        </div>
      )}

      {taskAppId ? (
        <TaskDialog
          applicationId={taskAppId}
          open={true}
          onOpenChange={(next) => {
            if (!next) setTaskAppId(null);
            setTaskAppId(next ? taskAppId : null);
          }}
        />
      ) : null}
    </div>
  );
}

function StageColumn({
  stage,
  rows,
  taskMap,
  meta,
  onSetTaskApp,
  onRemove,
  onStageChange,
}: {
  stage: (typeof APPLICATION_STAGES)[number];
  rows: AppRow[];
  taskMap: Record<string, { total: number; done: number }>;
  meta: ReturnType<typeof stageMeta>;
  onSetTaskApp: (id: Id<"applications"> | null) => void;
  onRemove: (applicationId: Id<"applications">) => void;
  onStageChange: (
    applicationId: Id<"applications">,
    stage: (typeof APPLICATION_STAGES)[number],
  ) => void;
}) {
  const progress = useMemo(() => {
    const totals = rows.reduce(
      (acc, r) => {
        const t = taskMap[r.application._id];
        return {
          total: acc.total + (t?.total ?? 0),
          done: acc.done + (t?.done ?? 0),
        };
      },
      { total: 0, done: 0 },
    );
    return totals.total === 0 ? null : totals.done / totals.total;
  }, [rows, taskMap]);

  return (
    <section
      className={`rounded-2xl border border-border bg-card p-4 shadow-soft ${meta.columnAccent}`}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-foreground">
          <span
            className={cn("size-5 shrink-0 rounded-full", meta.dot)}
            aria-hidden
          />
          {meta.label}
        </h3>
        <span className="font-mono text-[10px] font-bold text-muted-foreground">
          {rows.length}
        </span>
      </div>

      <div className="space-y-2.5 min-h-[200px]">
        {rows.map((row) => (
          <ApplicationCard
            key={row.application._id}
            row={row}
            progress={taskMap[row.application._id]}
            onSetTaskApp={onSetTaskApp}
            onRemove={onRemove}
            onStageChange={onStageChange}
          />
        ))}
        {rows.length === 0 && (
          <div className="text-[10px] text-muted-foreground/50 mt-2">
            {isTerminalStage(stage)
              ? "No applications in this stage yet."
              : "Use the stage menu on a card to move it here."}
          </div>
        )}
      </div>

      {progress !== null && (
        <div className="mt-3 w-full bg-muted rounded-full h-1.5">
          <div
            className="bg-primary h-1.5 rounded-full transition-all duration-300"
            style={{ width: `${Math.round(progress * 100)}%` }}
          />
        </div>
      )}
    </section>
  );
}

function ApplicationCard({
  row,
  progress,
  onSetTaskApp,
  onRemove,
  onStageChange,
}: {
  row: AppRow;
  progress: { total: number; done: number } | undefined;
  onSetTaskApp: (id: Id<"applications"> | null) => void;
  onRemove: (applicationId: Id<"applications">) => void;
  onStageChange: (
    applicationId: Id<"applications">,
    stage: (typeof APPLICATION_STAGES)[number],
  ) => void;
}) {
  const { application, opportunity } = row;
  const opportunityLink = opportunity
    ? `/opportunities/${opportunity.slug}`
    : "#";

  return (
    <article className="rounded-xl border border-border bg-card p-3 shadow-soft transition-colors hover:border-primary/30">
      <Link
        href={opportunityLink}
        className="absolute inset-0 z-0 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/70"
        aria-label={
          opportunity ? `View ${opportunity.title}` : "View opportunity"
        }
      />

      {opportunity && (
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground block mb-1">
          {opportunity.organization}
        </span>
      )}
      <h4 className="line-clamp-1 font-display text-sm font-bold tracking-tight text-foreground">
        {opportunity?.title ?? "Opportunity removed"}
      </h4>

      {progress && (
        <div className="mt-1.5">
          <div className="flex items-center justify-between text-[10px] text-muted-foreground mb-1">
            <span>Tasks</span>
            <span className="font-mono">
              {progress.done}/{progress.total}
            </span>
          </div>
          <div className="w-full bg-muted rounded-full h-1.5">
            <div
              className="bg-primary h-1.5 rounded-full"
              style={{
                width: `${Math.round((progress.done / progress.total) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2">
        {opportunity ? (
          <DeadlineChip
            opportunity={{
              deadlineAt: opportunity.deadlineAt ?? null,
              deadlineType: opportunity.deadlineType ?? null,
              status: opportunity.status ?? null,
            }}
          />
        ) : (
          <span className="font-mono text-[10px] text-muted-foreground">—</span>
        )}
        <span className="font-mono text-[10px] font-bold text-muted-foreground">
          {formatDateShort(application.updatedAt)}
        </span>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onSetTaskApp(application._id)}
          className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted"
        >
          <List className="size-3.5" /> Add task
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger>
            <button
              type="button"
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted transition-colors"
              aria-label="Stage options"
            >
              <MoreHorizontal className="size-4" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {APPLICATION_STAGES.map((targetStage) => {
              const already = targetStage === application.stage;
              return (
                <DropdownMenuItem
                  key={targetStage}
                  onClick={() => onStageChange(application._id, targetStage)}
                  className={cn(already ? "text-primary font-semibold" : "")}
                >
                  {already ? (
                    <>
                      {stageMeta(targetStage).label}{" "}
                      <span className="ml-auto text-[10px] font-normal text-muted-foreground">
                        Current
                      </span>
                    </>
                  ) : (
                    <>
                      {stageMeta(targetStage).label}
                      <span className="ml-auto text-[10px] font-normal text-muted-foreground">
                        Move to {stageMeta(targetStage).label}
                      </span>
                    </>
                  )}
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuItem
              onClick={() => onRemove(application._id)}
              className="text-not-eligible"
            >
              Remove application
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </article>
  );
}
