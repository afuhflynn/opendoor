"use client";

import { useConvexAuth, useQuery } from "convex/react";
import { ArrowLeft, PanelLeft } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  ResearchConversation,
  ResearchSkeleton,
} from "@/components/research/research-conversation";
import { ThreadSidebar } from "@/components/research/thread-sidebar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/convex/_generated/api";

export function ResearchWorkspace({ threadId }: { threadId?: string }) {
  if (!process.env.NEXT_PUBLIC_CONVEX_URL) {
    return (
      <ResearchNotice
        title="Research Copilot is not connected"
        description="Connect OpenDoor to its database to start a research conversation."
      />
    );
  }
  return <ConnectedWorkspace threadId={threadId} />;
}

function ConnectedWorkspace({ threadId }: { threadId?: string }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  if (isLoading) {
    return (
      <main className="flex min-h-dvh bg-background">
        <ResearchSkeleton />
      </main>
    );
  }
  if (!isAuthenticated) {
    return (
      <ResearchNotice
        title="Sign in to research opportunities"
        description="Your research conversations, saved opportunities, and applications are private to your account."
        signIn
      />
    );
  }
  return <AuthenticatedWorkspace threadId={threadId} />;
}

function AuthenticatedWorkspace({ threadId }: { threadId?: string }) {
  const threads = useQuery(api.copilot.listThreads, {});
  const [activeId, setActiveId] = useState(threadId);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <main className="flex h-dvh min-h-0 flex-col bg-background">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="md:hidden"
            aria-label="Open research conversations"
            onClick={() => setMobileOpen(true)}
          >
            <PanelLeft />
          </Button>
          <Link
            href="/dashboard"
            className="truncate font-display text-xl tracking-tight"
          >
            OpenDoor
            <span className="ml-2 font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
              Research
            </span>
          </Link>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex shrink-0 items-center gap-1.5 rounded text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Dashboard
        </Link>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="hidden w-64 shrink-0 border-r border-border bg-sidebar md:block">
          <ThreadSidebar threads={threads} activeId={activeId ?? threadId} />
        </aside>
        <ResearchConversation
          key={threadId ?? "new"}
          initialThreadId={threadId}
          onThreadCreated={setActiveId}
        />
      </div>

      <Dialog open={mobileOpen} onOpenChange={setMobileOpen}>
        <DialogContent className="h-[80dvh] w-[calc(100%-2rem)] min-w-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden bg-sidebar p-0">
          <DialogHeader className="border-b border-border p-4">
            <DialogTitle>Your research</DialogTitle>
            <DialogDescription className="sr-only">
              Choose, rename, or delete a saved research conversation.
            </DialogDescription>
          </DialogHeader>
          <div className="min-h-0 min-w-0">
            <ThreadSidebar
              threads={threads}
              activeId={activeId ?? threadId}
              onNavigate={() => setMobileOpen(false)}
            />
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}

function ResearchNotice({
  title,
  description,
  signIn = false,
}: {
  title: string;
  description: string;
  signIn?: boolean;
}) {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-6">
      <div className="max-w-md text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
          OpenDoor / Research
        </p>
        <h1 className="mt-3 font-display text-4xl tracking-tight">{title}</h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {description}
        </p>
        <Link
          href={signIn ? "/sign-in?next=/research" : "/"}
          className="mt-6 inline-flex rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          {signIn ? "Sign in" : "Back to OpenDoor"}
        </Link>
      </div>
    </main>
  );
}
