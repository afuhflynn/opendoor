"use client";

import { useMutation, useQuery } from "convex/react";
import { PanelLeft, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { decodePersistedMessages } from "@/lib/ai/message-codec";
import { MessageList } from "./message-list";
import { storePendingPrompt } from "./pending-prompt";
import { PromptComposer } from "./prompt-composer";
import { ResearchChat } from "./research-chat";
import {
  type ResearchThreadSummary,
  ThreadSidebar,
  ThreadSidebarSheet,
} from "./thread-sidebar";

/** Convex document ids are url-safe base-ish tokens; reject obvious junk. */
function isPlausibleThreadId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{16,80}$/.test(value);
}

function ChatChrome({ children }: { children: React.ReactNode }) {
  return (
    <section className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
      <header className="flex shrink-0 items-center gap-2.5 border-b border-border px-4 py-3 sm:px-5">
        <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
          <Sparkles className="size-4" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-bold tracking-tight">
            Research Copilot
          </p>
          <p className="truncate text-[11px] text-muted-foreground">
            Grounded in verified OpenDoor sources
          </p>
        </div>
      </header>
      {children}
    </section>
  );
}

function ChatSkeleton() {
  return (
    <ChatChrome>
      <div className="flex-1 space-y-5 overflow-hidden px-4 py-6 sm:px-6">
        <div className="flex justify-end">
          <Skeleton className="h-12 w-2/3 rounded-2xl rounded-br-md" />
        </div>
        <div className="flex gap-3">
          <Skeleton className="size-8 rounded-xl" />
          <div className="flex-1 space-y-2.5">
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-20 w-full rounded-2xl" />
          </div>
        </div>
        <div className="flex gap-3">
          <Skeleton className="size-8 rounded-xl" />
          <div className="flex-1 space-y-2.5">
            <Skeleton className="h-4 w-10/12" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </div>
      </div>
      <div className="shrink-0 border-t border-border p-3">
        <Skeleton className="h-[92px] w-full rounded-2xl" />
      </div>
    </ChatChrome>
  );
}

function ThreadMissing({ onNew }: { onNew: () => void }) {
  return (
    <ChatChrome>
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <span className="grid size-14 place-items-center rounded-2xl bg-muted text-muted-foreground">
          <Sparkles className="size-7" />
        </span>
        <h2 className="font-display text-xl font-bold">Thread not found</h2>
        <p className="max-w-sm text-sm leading-6 text-muted-foreground">
          This research thread may have been deleted, or the link is incorrect.
          Start a new thread to continue researching.
        </p>
        <Button
          type="button"
          className="mt-1 h-10 rounded-xl px-5"
          onClick={onNew}
        >
          Start new research
        </Button>
      </div>
    </ChatChrome>
  );
}

/**
 * Top-level Research surface. Always rendered inside the app shell; the
 * optional `threadId` comes from `/research/[threadId]`. The no-thread state
 * owns the first-prompt → createThread → sessionStorage handoff → navigation.
 */
export function ResearchWorkspace({ threadId }: { threadId?: string }) {
  const router = useRouter();
  const [mobileThreadsOpen, setMobileThreadsOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const threadsQuery = useQuery(api.research.listThreads, { limit: 50 });
  const threads = (threadsQuery ?? []) as ResearchThreadSummary[];

  const createThread = useMutation(api.research.createThread);
  const renameThread = useMutation(api.research.renameThread);
  const deleteThread = useMutation(api.research.deleteThread);

  const validThreadId =
    threadId && isPlausibleThreadId(threadId) ? threadId : null;

  const threadQuery = useQuery(
    api.research.getThread,
    validThreadId
      ? { threadId: validThreadId as Id<"researchThreads"> }
      : "skip",
  );

  const initialMessages = useMemo(
    () =>
      threadQuery?.messages
        ? decodePersistedMessages(threadQuery.messages)
        : [],
    [threadQuery],
  );

  const activeTitle = useMemo(
    () => threads.find((thread) => thread._id === validThreadId)?.title,
    [threads, validThreadId],
  );

  const goToThread = (id: string) => {
    setMobileThreadsOpen(false);
    router.push(`/research/${id}`);
  };

  const goToNew = () => {
    setMobileThreadsOpen(false);
    router.push("/research");
  };

  const handleRename = async (id: string, title: string) => {
    try {
      await renameThread({
        threadId: id as Id<"researchThreads">,
        title,
      });
      toast.success("Thread renamed");
    } catch (error) {
      console.error("[research] rename failed", error);
      toast.error("Could not rename the thread. Please try again.");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteThread({ threadId: id as Id<"researchThreads"> });
      toast.success("Research thread deleted");
      if (id === validThreadId) router.push("/research");
    } catch (error) {
      console.error("[research] delete failed", error);
      toast.error("Could not delete the thread. Please try again.");
    }
  };

  const handleFirstPrompt = async (text: string): Promise<boolean> => {
    if (creating) return false;
    setCreating(true);
    try {
      const id = await createThread({});
      storePendingPrompt(id, text);
      router.push(`/research/${id}`);
      return true;
    } catch (error) {
      console.error("[research] create thread failed", error);
      toast.error("Could not start a research thread. Please try again.");
      setCreating(false);
      return false;
    }
  };

  const sidebarProps = {
    threads,
    activeThreadId: validThreadId,
    loading: threadsQuery === undefined,
    onSelect: goToThread,
    onNew: goToNew,
    onRename: handleRename,
    onDelete: handleDelete,
  };

  let content: React.ReactNode;
  if (!validThreadId && threadId) {
    content = <ThreadMissing onNew={goToNew} />;
  } else if (!validThreadId) {
    content = (
      <ChatChrome>
        <MessageList
          messages={[]}
          status="ready"
          onPromptSelect={(prompt) => void handleFirstPrompt(prompt)}
          onApprovalResponse={() => undefined}
          onRegenerate={() => undefined}
        />
        <div className="shrink-0 space-y-2 border-t border-border bg-card/80 px-3 py-3 sm:px-4">
          <PromptComposer
            status={creating ? "submitted" : "ready"}
            onSend={handleFirstPrompt}
            onStop={() => undefined}
          />
          <p className="px-1 text-center text-[10.5px] leading-4 text-muted-foreground/80">
            The Copilot searches the verified OpenDoor catalogue first and cites
            every source.
          </p>
        </div>
      </ChatChrome>
    );
  } else if (threadQuery === undefined) {
    content = <ChatSkeleton />;
  } else if (threadQuery === null) {
    content = <ThreadMissing onNew={goToNew} />;
  } else {
    content = (
      <ResearchChat
        key={validThreadId}
        threadId={validThreadId}
        initialMessages={initialMessages}
        onThreadMissing={goToNew}
      />
    );
  }

  return (
    <div className="flex h-[calc(100dvh-13.5rem)] min-h-[520px] flex-col gap-3.5 md:h-[calc(100dvh-10.5rem)] lg:h-[calc(100dvh-9.75rem)] lg:flex-row lg:gap-5">
      <ThreadSidebar {...sidebarProps} />

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 rounded-xl px-3"
            onClick={() => setMobileThreadsOpen(true)}
          >
            <PanelLeft className="size-4" aria-hidden />
            Threads
          </Button>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">
            {activeTitle ?? "Research Copilot"}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-9 gap-1.5 rounded-xl px-3"
            onClick={goToNew}
          >
            <Sparkles className="size-4" aria-hidden />
            New
          </Button>
        </div>
        {content}
      </div>

      <ThreadSidebarSheet
        open={mobileThreadsOpen}
        onOpenChange={setMobileThreadsOpen}
        {...sidebarProps}
      />
    </div>
  );
}
