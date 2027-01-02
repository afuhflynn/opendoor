"use client";

import { useChat } from "@ai-sdk/react";
import {
  DefaultChatTransport,
  lastAssistantMessageIsCompleteWithApprovalResponses,
  type UIMessage,
} from "ai";
import { PanelRightClose, PanelRightOpen, Sparkles } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { describeChatError } from "./chat-error";
import { ChatErrorNotice } from "./chat-error-notice";
import { MessageList } from "./message-list";
import { takePendingPrompt } from "./pending-prompt";
import { PromptComposer, PromptSuggestions } from "./prompt-composer";
import { SourcesRail } from "./sources-rail";

/**
 * The live Research Copilot conversation. Mounted (and keyed) per thread;
 * initial messages are decoded from the Convex transcript and the server
 * remains authoritative via the `onEnd` sync in `/api/chat`.
 */
export function ResearchChat({
  threadId,
  initialMessages,
  onThreadMissing,
}: {
  threadId: string;
  initialMessages: UIMessage[];
  onThreadMissing: () => void;
}) {
  const transport = useMemo(
    () => new DefaultChatTransport({ api: "/api/chat" }),
    [],
  );

  const {
    messages,
    sendMessage,
    status,
    stop,
    regenerate,
    addToolApprovalResponse,
    error,
    clearError,
  } = useChat({
    id: threadId,
    messages: initialMessages,
    transport,
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithApprovalResponses,
  });

  const [online, setOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [sourcesOpen, setSourcesOpen] = useState(true);
  const autoSentRef = useRef(false);

  useEffect(() => {
    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  // Consume the one-shot starter prompt handed off from /research.
  useEffect(() => {
    if (autoSentRef.current) return;
    const pending = takePendingPrompt(threadId);
    if (pending) {
      autoSentRef.current = true;
      clearError();
      void sendMessage({ text: pending });
    }
  }, [threadId, sendMessage, clearError]);

  const handleSend = useCallback(
    (text: string) => {
      clearError();
      return sendMessage({ text });
    },
    [clearError, sendMessage],
  );

  const handleApprovalResponse = useCallback(
    (approvalId: string, approved: boolean) => {
      addToolApprovalResponse({ id: approvalId, approved });
    },
    [addToolApprovalResponse],
  );

  const errorView = error ? describeChatError(error, online) : null;
  const busy = status === "submitted" || status === "streaming";

  return (
    <div
      className={
        sourcesOpen
          ? "grid min-h-0 flex-1 grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1fr)_280px]"
          : "grid min-h-0 flex-1 grid-cols-1"
      }
    >
      <section className="flex min-h-0 min-w-0 flex-col overflow-hidden rounded-3xl border border-border bg-card shadow-soft">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-primary/12 text-primary">
              <Sparkles className="size-4" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="truncate font-display text-sm font-bold tracking-tight">
                Research Copilot
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                Grounded in verified OpenDoor sources · approvals required for
                saves &amp; applications
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setSourcesOpen((value) => !value)}
            className="hidden h-8 gap-1.5 px-2 text-xs 2xl:inline-flex"
            aria-pressed={sourcesOpen}
          >
            {sourcesOpen ? (
              <PanelRightClose className="size-4" />
            ) : (
              <PanelRightOpen className="size-4" />
            )}
            Sources
          </Button>
        </header>

        <MessageList
          messages={messages}
          status={status}
          onPromptSelect={(prompt) => void handleSend(prompt)}
          onApprovalResponse={handleApprovalResponse}
          onRegenerate={(messageId) =>
            void regenerate(messageId ? { messageId } : undefined)
          }
        />

        {errorView ? (
          <ChatErrorNotice
            view={errorView}
            busy={busy}
            onRetry={() => void regenerate()}
            onDismiss={clearError}
            onStartNew={onThreadMissing}
          />
        ) : null}

        <div className="shrink-0 space-y-2 border-t border-border bg-card/80 px-3 py-3 backdrop-blur sm:px-4">
          {messages.length > 0 ? (
            <PromptSuggestions
              onSelect={(prompt) => void handleSend(prompt)}
              disabled={busy}
              className="px-0.5"
            />
          ) : null}
          <PromptComposer
            status={status}
            onSend={handleSend}
            onStop={() => void stop()}
          />
          <p className="px-1 text-center text-[10.5px] leading-4 text-muted-foreground/80">
            Copilot can make mistakes. Verify deadlines and eligibility on the
            official source before applying.
          </p>
        </div>
      </section>

      {sourcesOpen ? (
        <SourcesRail
          messages={messages}
          onClose={() => setSourcesOpen(false)}
        />
      ) : null}
    </div>
  );
}
