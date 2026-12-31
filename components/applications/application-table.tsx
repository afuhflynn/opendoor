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
import type { Id } from "@/convex/_generated/dataModel";
import { stageMeta } from "@/lib/applications/stages";
import { formatDateShort } from "@/lib/format";
import { cn } from "@/lib/utils";
import { TaskDialog } from "./task-dialog";

export function ApplicationTable() {
  const rows = useQuery(api.applications.listMine);
  const tasks = useQuery(api.applications.listTasksMine);
  const remove = useMutation(api.applications.remove);
  const { openSubmit } = useShellActions();
  const [taskAppId, setTaskAppId] = useState<Id<"applications"> | null>(null);

  const taskMap = useMemo(() => {
    const map: Record<string, { total: number; done: number }> = {};
    (tasks ?? []).forEach((t) => {
      const bucket = map[t.applicationId] ?? { total: 0, done: 0 };
      bucket.total += 1;
      if (t.completedAt) bucket.done += 1;
      map[t.applicationId] = bucket;
    });
    return map;
  }, [tasks]);

  const data = useMemo(() => rows ?? [], [rows]);

  function handleRemove(applicationId: Id<"applications">) {
    if (!window.confirm("Remove this application?")) return;
    remove({ applicationId }).catch(() => {});
  }

  return (
    <div className="rounded-2xl border border-border bg-card shadow-soft overflow-hidden">
      <div className="border-b border-border bg-muted/40 p-3 flex items-center justify-between">
        <h2 className="font-display text-sm font-bold tracking-tight text-foreground">
          Application pipeline (table)
        </h2>
        <Button onClick={openSubmit} size="sm" className="rounded-lg">
          <Plus className="size-4" />
          Add application
        </Button>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead>
            <tr>
              <th className="h-10 text-[10px] uppercase tracking-wider font-bold text-muted-foreground bg-muted/30">
                Opportunity
              </th>
              <th className="h-10 text-[10px] uppercase tracking-wider font-bold text-muted-foreground bg-muted/30">
                Organization
              </th>
              <th className="h-10 text-[10px] uppercase tracking-wider font-bold text-muted-foreground bg-muted/30">
                Stage
              </th>
              <th className="h-10 text-[10px] uppercase tracking-wider font-bold text-muted-foreground bg-muted/30">
                Deadline
              </th>
              <th className="h-10 text-[10px] uppercase tracking-wider font-bold text-muted-foreground bg-muted/30">
                Tasks
              </th>
              <th className="h-10 text-[10px] uppercase tracking-wider font-bold text-muted-foreground bg-muted/30">
                Updated
              </th>
              <th className="h-10 text-[10px] uppercase tracking-wider font-bold text-muted-foreground bg-muted/30">
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => {
              const p = taskMap[row.application._id];
              return (
                <tr
                  key={row.application._id}
                  className="border-b border-border/40 last:border-0 group"
                >
                  <td className="p-3 align-top">
                    {row.opportunity ? (
                      <Link
                        href={`/opportunities/${row.opportunity.slug}`}
                        className="text-primary hover:underline"
                      >
                        {row.opportunity.title}
                      </Link>
                    ) : (
                      <span className="text-muted-foreground">
                        Opportunity removed
                      </span>
                    )}
                  </td>
                  <td className="p-3 align-top">
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {row.opportunity?.organization ?? "—"}
                    </span>
                  </td>
                  <td className="p-3 align-top">
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase",
                        stageMeta(row.application.stage).badge,
                      )}
                    >
                      {stageMeta(row.application.stage).label}
                    </span>
                  </td>
                  <td className="p-3 align-top">
                    <DeadlineChip
                      opportunity={{
                        deadlineAt: row.opportunity?.deadlineAt ?? null,
                        deadlineType: row.opportunity?.deadlineType ?? null,
                        status: row.opportunity?.status ?? null,
                      }}
                    />
                  </td>
                  <td className="p-3 align-top">
                    {p ? (
                      <span className="font-mono text-[11px] text-muted-foreground">
                        {p.done}/{p.total}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="p-3 align-top">
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {formatDateShort(row.application.updatedAt)}
                    </span>
                  </td>
                  <td className="p-3 align-top">
                    <ActionsMenu
                      applicationId={row.application._id}
                      onRemove={handleRemove}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {data.length === 0 && (
        <div className="p-12 text-center text-muted-foreground">
          No applications yet. Save an opportunity and start an application to
          track it here.
        </div>
      )}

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

function ActionsMenu({
  applicationId,
  onRemove,
}: {
  applicationId: Id<"applications">;
  onRemove: (applicationId: Id<"applications">) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger>
        <Button variant="ghost" size="icon" className="h-8 w-8">
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem
          onClick={() => onRemove(applicationId)}
          className="text-not-eligible"
        >
          Remove application
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
