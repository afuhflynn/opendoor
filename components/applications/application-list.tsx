"use client";

import { LayoutGrid, List } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { ApplicationBoard } from "./application-board";
import { ApplicationTable } from "./application-table";

export type AppView = "board" | "table";

export function ApplicationList() {
  const [view, setView] = useState<AppView>("board");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-1 shadow-soft">
          <button
            type="button"
            aria-pressed={view === "board"}
            onClick={() => setView("board")}
            className={cn(
              "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors",
              view === "board"
                ? "bg-primary text-primary-foreground shadow-soft"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <LayoutGrid className="size-4" /> Board
          </button>
          <button
            type="button"
            aria-pressed={view === "table"}
            onClick={() => setView("table")}
            className={cn(
              "flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm font-medium transition-colors",
              view === "table"
                ? "bg-primary text-primary-foreground shadow-soft"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <List className="size-4" /> Table
          </button>
        </div>
      </div>

      {view === "board" ? <ApplicationBoard /> : <ApplicationTable />}
    </div>
  );
}
