"use client";

import { useMutation } from "convex/react";
import { MessageSquareText, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";

export type ResearchThread = {
  _id: string;
  title: string;
  lastMessagePreview: string;
  updatedAt: number;
};

function plainPreview(text: string) {
  return text
    .replace(/!?\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/\[S\d+\]/g, "")
    .split("*")
    .join("")
    .split("`")
    .join("")
    .replace(/(^|\s)(?:#{1,6}|-)\s+/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function ThreadSidebar({
  threads,
  activeId,
  onNavigate,
}: {
  threads: ResearchThread[] | undefined;
  activeId?: string;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const rename = useMutation(api.copilot.renameThread);
  const remove = useMutation(api.copilot.deleteThread);
  const [editing, setEditing] = useState<ResearchThread | null>(null);
  const [deleting, setDeleting] = useState<ResearchThread | null>(null);
  const [title, setTitle] = useState("");
  const [pending, setPending] = useState(false);

  async function saveRename() {
    if (!editing || !title.trim()) return;
    setPending(true);
    try {
      await rename({ threadId: editing._id, title: title.trim() });
      setEditing(null);
    } catch {
      toast.error("The conversation could not be renamed.");
    } finally {
      setPending(false);
    }
  }

  async function confirmDelete() {
    if (!deleting) return;
    setPending(true);
    try {
      await remove({ threadId: deleting._id });
      if (deleting._id === activeId) router.push("/research");
      setDeleting(null);
      toast.success("Conversation deleted.");
    } catch {
      toast.error("The conversation could not be deleted.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-b border-border p-3">
        <Link
          href="/research"
          onClick={onNavigate}
          className="flex h-9 items-center justify-center gap-2 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground outline-none hover:bg-primary/90 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <Plus className="size-4" aria-hidden="true" />
          New research
        </Link>
      </div>
      <nav
        aria-label="Research conversations"
        className="min-h-0 flex-1 overflow-y-auto p-2"
      >
        <p className="px-2 pt-1 pb-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
          Conversations
        </p>
        {threads === undefined ? (
          <div>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : threads.length === 0 ? (
          <p className="px-2 py-3 text-sm leading-6 text-muted-foreground">
            Your conversations will be saved here.
          </p>
        ) : (
          <ul className="space-y-1">
            {threads.map((thread) => (
              <li
                key={thread._id}
                className={cn(
                  "group rounded-lg",
                  activeId === thread._id ? "bg-accent" : "hover:bg-muted",
                )}
              >
                <Link
                  href={`/research/${thread._id}`}
                  onClick={onNavigate}
                  aria-current={activeId === thread._id ? "page" : undefined}
                  className="flex gap-2 rounded-lg px-2 pt-2 pb-1.5 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <MessageSquareText
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {thread.title}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {plainPreview(thread.lastMessagePreview) ||
                        "No messages yet"}
                    </span>
                  </span>
                </Link>
                <div className="flex justify-end px-1 pb-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-label={`Rename ${thread.title}`}
                    onClick={() => {
                      setEditing(thread);
                      setTitle(thread.title);
                    }}
                  >
                    <Pencil />
                    Rename
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    aria-label={`Delete ${thread.title}`}
                    onClick={() => setDeleting(thread)}
                  >
                    <Trash2 />
                    Delete
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </nav>

      <Dialog
        open={editing !== null}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent>
          <form
            className="grid gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void saveRename();
            }}
          >
            <DialogHeader>
              <DialogTitle>Rename conversation</DialogTitle>
              <DialogDescription>
                Choose a title that helps you find this research later.
              </DialogDescription>
            </DialogHeader>
            <label
              htmlFor="research-thread-title"
              className="grid gap-1.5 text-sm"
            >
              Title
              <Input
                id="research-thread-title"
                value={title}
                maxLength={160}
                required
                autoFocus
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <DialogFooter>
              <DialogClose render={<Button type="button" variant="outline" />}>
                Cancel
              </DialogClose>
              <Button type="submit" disabled={pending || !title.trim()}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete conversation?</DialogTitle>
            <DialogDescription>
              This permanently deletes “{deleting?.title}” and its messages.
              Saved opportunities and applications will remain.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" />}>
              Cancel
            </DialogClose>
            <Button
              type="button"
              variant="destructive"
              disabled={pending}
              onClick={() => void confirmDelete()}
            >
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
