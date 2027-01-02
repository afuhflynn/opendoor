"use client";

import {
  MessageSquarePlus,
  MoreHorizontal,
  Pencil,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ResearchThreadSummary = {
  _id: string;
  title: string;
  lastMessagePreview: string;
  updatedAt: number;
};

const THREAD_SKELETON_IDS = [
  "skeleton-thread-1",
  "skeleton-thread-2",
  "skeleton-thread-3",
  "skeleton-thread-4",
  "skeleton-thread-5",
] as const;

export type ThreadSidebarProps = {
  threads: ResearchThreadSummary[] | undefined;
  activeThreadId: string | null;
  loading?: boolean;
  onSelect: (threadId: string) => void;
  onNew: () => void;
  onRename: (threadId: string, title: string) => Promise<void> | void;
  onDelete: (threadId: string) => Promise<void> | void;
};

function ThreadRow({
  thread,
  active,
  onSelect,
  onRename,
  onDelete,
}: {
  thread: ResearchThreadSummary;
  active: boolean;
  onSelect: (id: string) => void;
  onRename: ThreadSidebarProps["onRename"];
  onDelete: ThreadSidebarProps["onDelete"];
}) {
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [draft, setDraft] = useState(thread.title);
  const [busy, setBusy] = useState(false);

  const submitRename = async () => {
    const title = draft.trim();
    if (!title || busy) return;
    setBusy(true);
    try {
      await onRename(thread._id, title);
      setRenameOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await onDelete(thread._id);
      setDeleteOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={cn(
        "group flex items-center gap-1 rounded-2xl border px-2 py-1.5 transition-colors",
        active
          ? "border-primary/35 bg-primary/[0.08]"
          : "border-transparent hover:bg-muted/70",
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(thread._id)}
        className="min-w-0 flex-1 rounded-xl px-1.5 py-1 text-left focus-visible:outline-2 focus-visible:outline-ring"
        aria-current={active ? "page" : undefined}
      >
        <span
          className={cn(
            "block truncate text-[13px] font-semibold",
            active ? "text-foreground" : "text-foreground/85",
          )}
        >
          {thread.title || "New research"}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <span className="truncate">
            {thread.lastMessagePreview || "No messages yet"}
          </span>
        </span>
        <span className="mt-0.5 block font-mono text-[10px] uppercase tracking-wide text-muted-foreground/75">
          {relativeTime(thread.updatedAt)}
        </span>
      </button>

      <DropdownMenu>
        <DropdownMenuTrigger
          type="button"
          aria-label={`Actions for ${thread.title}`}
          className="grid size-7 shrink-0 place-items-center rounded-lg text-muted-foreground opacity-0 transition-opacity hover:bg-background hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 data-popup-open:opacity-100"
        >
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem onSelect={() => setRenameOpen(true)}>
            <Pencil className="size-3.5" />
            Rename
          </DropdownMenuItem>
          <DropdownMenuItem
            variant="destructive"
            onSelect={() => setDeleteOpen(true)}
          >
            <Trash2 className="size-3.5" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename research</DialogTitle>
            <DialogDescription>
              Give this thread a short, recognizable title.
            </DialogDescription>
          </DialogHeader>
          <Input
            value={draft}
            maxLength={80}
            autoFocus
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") void submitRename();
            }}
          />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setRenameOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              type="button"
              onClick={() => void submitRename()}
              disabled={busy || !draft.trim()}
            >
              {busy ? "Saving…" : "Save title"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this research thread?</DialogTitle>
            <DialogDescription>
              “{thread.title}” and its full conversation will be permanently
              removed. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteOpen(false)}
              disabled={busy}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => void confirmDelete()}
              disabled={busy}
            >
              {busy ? "Deleting…" : "Delete thread"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ThreadList(props: ThreadSidebarProps) {
  const {
    threads,
    activeThreadId,
    loading,
    onSelect,
    onNew,
    onRename,
    onDelete,
  } = props;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="px-3 pt-3">
        <Button
          type="button"
          onClick={onNew}
          className="h-10 w-full justify-start gap-2 rounded-2xl px-3.5 text-sm font-semibold"
        >
          <MessageSquarePlus className="size-4" />
          New research
        </Button>
      </div>

      <div className="mt-3 min-h-0 flex-1 space-y-1 overflow-y-auto px-2.5 pb-3">
        {loading && !threads ? (
          <div className="space-y-2 p-1">
            {THREAD_SKELETON_IDS.map((id) => (
              <Skeleton key={id} className="h-[68px] w-full rounded-2xl" />
            ))}
          </div>
        ) : threads && threads.length > 0 ? (
          threads.map((thread) => (
            <ThreadRow
              key={thread._id}
              thread={thread}
              active={thread._id === activeThreadId}
              onSelect={onSelect}
              onRename={onRename}
              onDelete={onDelete}
            />
          ))
        ) : (
          <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <span className="grid size-10 place-items-center rounded-2xl bg-muted text-muted-foreground">
              <Sparkles className="size-5" />
            </span>
            <p className="text-xs leading-5 text-muted-foreground">
              No research threads yet. Ask your first question to start one.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function ThreadSidebar(props: ThreadSidebarProps) {
  return (
    <aside className="hidden w-72 shrink-0 flex-col self-stretch overflow-hidden rounded-3xl border border-border bg-card shadow-soft lg:flex">
      <div className="flex items-center gap-2 border-b border-border px-4 py-3.5">
        <Sparkles className="size-4 text-primary" aria-hidden />
        <h2 className="font-display text-sm font-bold tracking-tight">
          Research threads
        </h2>
      </div>
      <ThreadList {...props} />
    </aside>
  );
}

export function ThreadSidebarSheet({
  open,
  onOpenChange,
  ...props
}: ThreadSidebarProps & {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[86%] max-w-sm gap-0 p-0">
        <SheetHeader className="border-b border-border px-4 py-3.5 text-left">
          <SheetTitle className="flex items-center gap-2 font-display text-base">
            <Sparkles className="size-4 text-primary" />
            Research threads
          </SheetTitle>
          <SheetDescription className="sr-only">
            Browse, rename and delete your research conversations.
          </SheetDescription>
        </SheetHeader>
        <ThreadList
          {...props}
          onSelect={(id) => {
            props.onSelect(id);
            onOpenChange(false);
          }}
        />
      </SheetContent>
    </Sheet>
  );
}
