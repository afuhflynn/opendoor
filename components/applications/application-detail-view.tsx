"use client";

import { useMutation, useQuery } from "convex/react";
import { List, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DeadlineChip } from "@/components/opportunities/deadline-chip";
import { EligibilityStamp } from "@/components/opportunities/eligibility-stamp";
import { SaveButton } from "@/components/opportunities/save-button";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { APPLICATION_STAGES, stageMeta } from "@/lib/applications/stages";
import { formatDateLong, formatDateShort } from "@/lib/format";
import { cn } from "@/lib/utils";
import { TaskDialog } from "./task-dialog";

export function ApplicationDetailView({
  row,
}: {
  row: {
    application: Doc<"applications">;
    opportunity: Doc<"opportunities"> | null;
  };
}) {
  const { application, opportunity } = row;
  const [taskAppId, setTaskAppId] = useState<Id<"applications"> | null>(null);
  const [notes, setNotes] = useState(application.notes);
  const notesRef = useRef(notes);
  const [saving, setSaving] = useState(false);

  const tasks = useQuery(api.applications.listTasks, {
    applicationId: application._id,
  });
  const updateStage = useMutation(api.applications.updateStage);
  const updateNotes = useMutation(api.applications.updateNotes);
  const updateTask = useMutation(api.applications.updateTask);
  const deleteTask = useMutation(api.applications.deleteTask);

  const deadlineInfo = useMemo(
    () =>
      opportunity
        ? {
            label: opportunity.deadlineAt
              ? formatDateShort(opportunity.deadlineAt)
              : "No deadline",
            chip: opportunity.deadlineAt
              ? formatDateShort(opportunity.deadlineAt)
              : "TBA",
          }
        : { label: "No deadline", chip: "TBA" },
    [opportunity],
  );

  const debouncedNotes = useCallback((value: string) => {
    notesRef.current = value;
    setNotes(value);
  }, []);

  // Autosave notes after the user stops typing for 1.5s.
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (notesRef.current !== application.notes) {
        setSaving(true);
        await updateNotes({
          applicationId: application._id,
          notes: notesRef.current,
        }).catch(() => {});
        setSaving(false);
      }
    }, 1500);
    return () => clearTimeout(timer);
  }, [application._id, updateNotes, application.notes]);

  async function handleToggleTask(
    taskId: Id<"applicationTasks">,
    completed: boolean,
  ) {
    await updateTask({ taskId, completed }).catch(() => {});
  }

  async function handleDeleteTask(taskId: Id<"applicationTasks">) {
    if (!window.confirm("Remove this task?")) return;
    await deleteTask({ taskId }).catch(() => {});
  }

  return (
    <div className="flex flex-col lg:flex-row gap-8">
      <main className="flex-1 min-w-0">
        <header className="mb-6 flex flex-col gap-2">
          {opportunity && (
            <>
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                {opportunity.organization}
              </span>
              <h1 className="mt-1 line-clamp-1 font-display text-[24px] font-bold tracking-tight text-foreground">
                Application: {opportunity.title}
              </h1>
            </>
          )}
          {!opportunity && (
            <h1 className="font-display text-[24px] font-bold tracking-tight text-foreground">
              Application
            </h1>
          )}
        </header>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
              Stage
            </h2>
            <DropdownMenu>
              <DropdownMenuTrigger>
                <Button
                  variant="outline"
                  size="sm"
                  className={cn(
                    "rounded-xl text-sm font-semibold",
                    stageMeta(application.stage).badge,
                  )}
                >
                  {stageMeta(application.stage).label}
                  <MoreHorizontal className="ml-2 size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {APPLICATION_STAGES.map((targetStage) => (
                  <DropdownMenuItem
                    key={targetStage}
                    onClick={() =>
                      updateStage({
                        applicationId: application._id,
                        stage: targetStage,
                      }).catch(() => {})
                    }
                    className={cn(
                      targetStage === application.stage
                        ? "text-primary font-semibold"
                        : "",
                    )}
                  >
                    {stageMeta(targetStage).label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="mt-4 flex flex-col gap-2">
            {APPLICATION_STAGES.map((stage) => (
              <TimelineItem
                key={stage}
                stage={stage}
                isActive={stage === application.stage}
                isCompleted={isCompletedStage(stage, application.stage)}
                meta={stageMeta(stage)}
                timestamp={
                  stage === "submitted" ? application.submittedAt : undefined
                }
              />
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft mb-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
              Tasks
            </h2>
            <button
              type="button"
              onClick={() => setTaskAppId(application._id)}
              className="text-xs font-semibold text-primary hover:underline"
            >
              <List className="mr-1 size-3.5" /> Add task
            </button>
          </div>

          <div className="space-y-2">
            {(tasks ?? []).map((task) => (
              <TaskItem
                key={task._id}
                task={task}
                onToggle={handleToggleTask}
                onDelete={handleDeleteTask}
              />
            ))}
            {tasks === undefined ? (
              <div className="h-24 flex items-center justify-center rounded-xl border border-dashed border-border bg-card/50">
                <span className="text-sm text-muted-foreground">
                  Loading tasks…
                </span>
              </div>
            ) : (
              tasks.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No tasks yet. Add one to track your next steps.
                </p>
              )
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
              Notes
            </h2>
          </div>
          <Textarea
            value={notes}
            onChange={(event) => debouncedNotes(event.target.value)}
            placeholder="Notes about this application…"
            className="min-h-[120px] disabled:opacity-100"
            disabled={saving}
          />
          {saving && (
            <p className="mt-1.5 text-xs text-muted-foreground">Saving…</p>
          )}
        </section>
      </main>

      <aside className="hidden lg:flex lg:w-[300px] flex-col gap-4 lg:sticky lg:top-5">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          {opportunity && (
            <>
              <EligibilityStamp status={null} size="lg" showLabel={false} />
              <Link
                href={`/opportunities/${opportunity.slug}`}
                className="mt-2 block truncate text-sm font-semibold text-primary hover:underline"
              >
                Open opportunity page
              </Link>
              <SaveButton
                opportunityId={opportunity._id}
                saved={true}
                variant="full"
              />
            </>
          )}
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted-foreground mb-2">
            Deadline
          </p>
          <DeadlineChip
            opportunity={
              opportunity ?? {
                deadlineAt: null,
                deadlineType: null,
                status: null,
              }
            }
          />
          <p className="text-sm leading-6">{deadlineInfo.label}</p>
          {opportunity?.lastVerifiedAt && (
            <p className="mt-2 font-mono text-[10px] uppercase tracking-[0.18em] text-muted-foreground">
              Source verified {formatDateLong(opportunity.lastVerifiedAt)}
            </p>
          )}
        </div>
      </aside>

      {taskAppId ? (
        <TaskDialog
          applicationId={taskAppId}
          open={true}
          onOpenChange={(next) => setTaskAppId(next ? taskAppId : null)}
        />
      ) : null}
    </div>
  );
}

function TimelineItem({
  isActive,
  isCompleted,
  meta,
  timestamp,
}: {
  stage: (typeof APPLICATION_STAGES)[number];
  isActive: boolean;
  isCompleted: boolean;
  meta: ReturnType<typeof stageMeta>;
  timestamp?: number;
}) {
  return (
    <div className="relative flex items-start gap-3 pl-4 py-2">
      <span
        className={cn(
          "absolute left-0 -top-0.5 size-2.5 rounded-full",
          isActive ? "bg-primary" : isCompleted ? "bg-eligible" : "bg-muted",
        )}
        aria-hidden
      />
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center gap-2">
          <span
            className={cn(
              "text-[10px] font-bold uppercase tracking-wide",
              isActive ? "text-primary" : "text-muted-foreground/60",
            )}
          >
            {meta.label}
          </span>
          {isActive && (
            <span className="text-[10px] font-bold text-muted-foreground">
              Current
            </span>
          )}
          {isCompleted && timestamp && (
            <span className="ml-auto text-[10px] font-normal text-muted-foreground">
              {formatDateShort(timestamp)}
            </span>
          )}
        </div>
        <p className="text-[11px] leading-5 text-muted-foreground">
          {meta.hint}
        </p>
      </div>
    </div>
  );
}

function isCompletedStage(
  stage: (typeof APPLICATION_STAGES)[number],
  current: (typeof APPLICATION_STAGES)[number],
): boolean {
  const order = APPLICATION_STAGES.indexOf(current);
  return order >= 0 && APPLICATION_STAGES.indexOf(stage) < order;
}

function TaskItem({
  task,
  onToggle,
  onDelete,
}: {
  task: {
    _id: Id<"applicationTasks">;
    title: string;
    type: string;
    dueAt?: number | null;
    completedAt?: number | null;
    order: number;
  };
  onToggle: (taskId: Id<"applicationTasks">, completed: boolean) => void;
  onDelete: (taskId: Id<"applicationTasks">) => void;
}) {
  const completed = Boolean(task.completedAt);
  const dueLabel = task.dueAt ? formatDateShort(task.dueAt) : null;
  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-card/50 p-2.5">
      <button
        type="button"
        onClick={() => onToggle(task._id, !completed)}
        aria-pressed={completed}
        className="shrink-0"
      >
        {completed ? (
          <span className="size-5 rounded-full border-2 border-eligible flex items-center justify-center">
            <span className="size-2.5 rounded-full bg-eligible" aria-hidden />
          </span>
        ) : (
          <span className="size-5 rounded-full border border-border flex items-center justify-center" />
        )}
      </button>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-foreground line-clamp-1">
          {task.title}
        </p>
        <div className="flex items-center gap-2 mt-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            {task.type}
          </span>
          {dueLabel && (
            <span className="font-mono text-[10px] text-muted-foreground">
              · {dueLabel}
            </span>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => onDelete(task._id)}
        className="shrink-0 p-1 text-muted-foreground hover:text-not-eligible transition-colors"
        aria-label="Delete task"
      >
        <span className="size-3.5">×</span>
      </button>
    </div>
  );
}
