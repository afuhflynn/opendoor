"use client";

import type { ChatStatus, UIMessage } from "ai";
import { ArrowDown, Sparkles } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { ResearchMessage } from "./message-item";
import { PromptSuggestions } from "./prompt-composer";

function lastAssistantId(messages: UIMessage[]): string | undefined {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === "assistant") return messages[i].id;
  }
  return undefined;
}

export function MessageList({
  messages,
  status,
  onPromptSelect,
  onApprovalResponse,
  onRegenerate,
}: {
  messages: UIMessage[];
  status: ChatStatus;
  onPromptSelect: (prompt: string) => void;
  onApprovalResponse: (approvalId: string, approved: boolean) => void;
  onRegenerate: (messageId?: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const previousCount = useRef(messages.length);
  const [showJump, setShowJump] = useState(false);

  const isWorking = status === "submitted" || status === "streaming";
  const showTypingIndicator =
    status === "submitted" &&
    (messages.length === 0 || messages[messages.length - 1]?.role === "user");

  const scrollToBottom = useCallback((behavior: ScrollBehavior = "auto") => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  // Follow the stream while pinned to the bottom. A newly sent user message
  // always re-pins, even if the user had scrolled up in history.
  useLayoutEffect(() => {
    if (messages.length > previousCount.current) {
      const last = messages[messages.length - 1];
      if (last?.role === "user") stickToBottom.current = true;
    }
    previousCount.current = messages.length;
    if (stickToBottom.current) scrollToBottom();
  }, [messages, scrollToBottom]);

  // Smooth-follow on streaming text/tool updates (same message count).
  useEffect(() => {
    if (stickToBottom.current && isWorking) scrollToBottom();
  });

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distance < 120;
    stickToBottom.current = near;
    setShowJump(!near);
  };

  const lastAssistant = lastAssistantId(messages);

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="h-full overflow-y-auto overscroll-contain"
        aria-live="polite"
      >
        {messages.length === 0 ? (
          <div className="flex min-h-full items-center justify-center px-4 py-10 sm:px-8">
            <div className="w-full max-w-xl text-center">
              <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary ring-1 ring-primary/20">
                <Sparkles className="size-7" aria-hidden />
              </span>
              <h2 className="mt-5 font-display text-2xl font-bold tracking-tight sm:text-3xl">
                Research that opens doors
              </h2>
              <p className="mx-auto mt-2.5 max-w-md text-sm leading-6 text-muted-foreground">
                Ask about fully funded fellowships, upcoming deadlines or what
                you are missing for a specific opportunity. Every answer is
                grounded in OpenDoor&apos;s verified sources.
              </p>
              <PromptSuggestions
                variant="grid"
                onSelect={onPromptSelect}
                className="mx-auto mt-7 max-w-md text-left"
              />
            </div>
          </div>
        ) : (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-6 sm:px-6">
            {messages.map((message) => (
              <ResearchMessage
                key={message.id}
                message={message}
                streaming={
                  isWorking &&
                  message.role === "assistant" &&
                  message.id === lastAssistant
                }
                canRegenerate={
                  status === "ready" &&
                  message.role === "assistant" &&
                  message.id === lastAssistant
                }
                onRegenerate={() => onRegenerate(message.id)}
                onApprovalResponse={onApprovalResponse}
              />
            ))}

            {showTypingIndicator ? (
              <div className="flex items-center gap-3 pl-11 text-sm text-muted-foreground">
                <span className="flex gap-1" aria-hidden>
                  <span className="size-2 animate-bounce rounded-full bg-primary [animation-delay:-0.3s]" />
                  <span className="size-2 animate-bounce rounded-full bg-primary [animation-delay:-0.15s]" />
                  <span className="size-2 animate-bounce rounded-full bg-primary" />
                </span>
                Contacting research models…
              </div>
            ) : null}
          </div>
        )}
      </div>

      <button
        type="button"
        onClick={() => {
          stickToBottom.current = true;
          setShowJump(false);
          scrollToBottom("smooth");
        }}
        aria-label="Jump to latest message"
        className={cn(
          "absolute bottom-4 left-1/2 z-10 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-border bg-card text-foreground shadow-float transition-all",
          showJump
            ? "translate-y-0 opacity-100"
            : "pointer-events-none translate-y-2 opacity-0",
        )}
      >
        <ArrowDown className="size-4" />
      </button>
    </div>
  );
}
