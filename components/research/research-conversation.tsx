"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { useQuery } from "convex/react";
import {
  AlertCircle,
  ArrowUpRight,
  ExternalLink,
  LoaderCircle,
  RotateCcw,
  WifiOff,
} from "lucide-react";
import Link from "next/link";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Bubble } from "@/components/ai-elements/bubble";
import { Markdown } from "@/components/ai-elements/markdown";
import { Message, MessageContent } from "@/components/ai-elements/message";
import { MessageScroller } from "@/components/ai-elements/message-scroller";
import { PromptInput } from "@/components/ai-elements/prompt-input";
import {
  type AnyPart,
  ResearchApproval,
  ResearchTrace,
} from "@/components/research/tool-parts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/convex/_generated/api";
import { SUGGESTED_PROMPTS } from "@/lib/ai/prompts";
import {
  collectCitations,
  isSideEffectTool,
  record,
  safeHttpUrl,
  storedToUIMessage,
  toolNameOf,
} from "@/lib/contracts/copilot";
import {
  type ChatErrorInfo,
  chatErrorInfo,
  parseChatError,
  serializeChatError,
} from "@/lib/research/chat-errors";

function textOf(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("");
}

export function ResearchConversation({
  initialThreadId,
  onThreadCreated,
}: {
  initialThreadId?: string;
  onThreadCreated: (id: string) => void;
}) {
  const data = useQuery(
    api.copilot.getThread,
    initialThreadId ? { threadId: initialThreadId } : "skip",
  );

  if (!initialThreadId) {
    return (
      <Conversation initialMessages={[]} onThreadCreated={onThreadCreated} />
    );
  }
  if (data === undefined) return <ResearchSkeleton />;
  if (data === null) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
        <h2 className="font-display text-3xl">Conversation not found</h2>
        <p className="text-sm text-muted-foreground">
          It may have been deleted, or you may not have access to it.
        </p>
        <Link
          href="/research"
          className="text-sm text-secondary underline underline-offset-4"
        >
          Start new research
        </Link>
      </div>
    );
  }
  return (
    <StoredConversation
      threadId={initialThreadId}
      data={data}
      onThreadCreated={onThreadCreated}
    />
  );
}

type ThreadData = {
  thread: { title: string; lockUntil: number | null };
  messages: Parameters<typeof storedToUIMessage>[0][];
};

function StoredConversation({
  threadId,
  data,
  onThreadCreated,
}: {
  threadId: string;
  data: ThreadData;
  onThreadCreated: (id: string) => void;
}) {
  return (
    <Conversation
      initialThreadId={threadId}
      initialMessages={data.messages.map(storedToUIMessage)}
      stored={data}
      onThreadCreated={onThreadCreated}
    />
  );
}

type Attempt =
  | { action: "message"; id: string; text: string }
  | { action: "retry" }
  | { action: "approval"; approvalId: string; approved: boolean };

function Conversation({
  initialThreadId,
  initialMessages,
  stored,
  onThreadCreated,
}: {
  initialThreadId?: string;
  initialMessages: UIMessage[];
  stored?: ThreadData;
  onThreadCreated: (id: string) => void;
}) {
  const [threadId, setThreadId] = useState(initialThreadId);
  const threadRef = useRef(initialThreadId);
  const [draft, setDraft] = useState("");
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const attemptRef = useRef<Attempt | null>(null);
  const rejectedRef = useRef(false);
  const createdRef = useRef(onThreadCreated);
  createdRef.current = onThreadCreated;

  // Subscribe to a thread created from /research as well.
  const live = useQuery(
    api.copilot.getThread,
    threadId && !stored ? { threadId } : "skip",
  );
  const current = stored ?? live ?? undefined;
  const storedMessages = useMemo(
    () => current?.messages.map(storedToUIMessage) ?? initialMessages,
    [current, initialMessages],
  );
  const storedRef = useRef(storedMessages);
  storedRef.current = storedMessages;

  const transport = useMemo(
    () =>
      new DefaultChatTransport<UIMessage>({
        api: "/api/chat",
        prepareSendMessagesRequest: ({ messages, body }) => {
          const extra = record(body);
          const id = threadRef.current;
          if (extra.action === "retry" || extra.action === "approval") {
            return { body: { ...extra, threadId: id } };
          }
          const last = [...messages].reverse().find((m) => m.role === "user");
          return {
            body: {
              action: "message",
              ...(id ? { threadId: id } : {}),
              message: {
                id: last?.id,
                role: "user",
                text: last ? textOf(last) : "",
              },
            },
          };
        },
        fetch: async (input, init) => {
          let response: Response;
          try {
            response = await fetch(input, init);
          } catch (error) {
            if (error instanceof DOMException && error.name === "AbortError") {
              throw error;
            }
            const info: ChatErrorInfo = navigator.onLine
              ? chatErrorInfo({
                  code: "STREAM_FAILED",
                  message:
                    "The connection failed. Check your network and try again.",
                })
              : chatErrorInfo({
                  code: "OFFLINE",
                  message: "Reconnect to the internet, then try again.",
                });
            throw new Error(serializeChatError(info));
          }
          let bodyData: unknown;
          if (!response.ok) {
            bodyData = await response
              .clone()
              .json()
              .catch(() => null);
          }
          const id =
            response.headers.get("x-research-thread-id") ??
            (typeof record(bodyData).threadId === "string"
              ? String(record(bodyData).threadId)
              : null);
          if (id && !threadRef.current) {
            threadRef.current = id;
            setThreadId(id);
            createdRef.current(id);
            window.history.replaceState(null, "", `/research/${id}`);
          }
          if (!response.ok) {
            rejectedRef.current = true;
            const retry = Number(response.headers.get("Retry-After"));
            const info = chatErrorInfo(
              {
                ...record(bodyData),
                ...(retry > 0 ? { retryAfter: retry } : {}),
              },
              response.status,
            );
            throw new Error(serializeChatError(info));
          }
          if (response.status === 204) {
            // Approval saved while other proposed actions still need a decision.
            return new Response(
              'data: {"type":"start","messageId":"' +
                (storedRef.current[storedRef.current.length - 1]?.id ??
                  "pending") +
                '"}\n\ndata: {"type":"finish"}\n\ndata: [DONE]\n\n',
              {
                headers: {
                  "content-type": "text/event-stream",
                  "x-vercel-ai-ui-message-stream": "v1",
                },
              },
            );
          }
          return response;
        },
      }),
    [],
  );

  const chat = useChat({
    messages: initialMessages,
    transport,
    generateId: () => crypto.randomUUID(),
    onFinish: () => setSyncing(true),
  });
  const {
    messages,
    setMessages,
    sendMessage,
    status,
    error,
    clearError,
    stop,
  } = chat;
  const busy = status === "submitted" || status === "streaming";

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // Support links from opportunity pages without adding a route dependency.
  useEffect(() => {
    if (initialThreadId) return;
    const opportunity = new URLSearchParams(window.location.search).get(
      "opportunity",
    );
    if (opportunity) {
      setDraft(
        "What am I missing for this scholarship? (" +
          opportunity.slice(0, 200) +
          ")",
      );
    }
  }, [initialThreadId]);

  // Restore the authoritative saved conversation after streaming or when
  // another update arrives while this view is idle.
  const storedKey = useMemo(
    () => JSON.stringify(storedMessages),
    [storedMessages],
  );
  const previousStoredKey = useRef(storedKey);
  useEffect(() => {
    if (busy) return;
    const changed = previousStoredKey.current !== storedKey;
    if (!changed && !syncing) return;
    previousStoredKey.current = storedKey;
    if (current) {
      setMessages(storedRef.current);
    } else if (rejectedRef.current) {
      setMessages([]);
    }
    setSyncing(false);
  }, [busy, storedKey, syncing, current, setMessages]);

  function submit(text: string, restoreId?: string) {
    if (!text.trim() || busy) return;
    if (!navigator.onLine) {
      setOnline(false);
      setDraft(text);
      return;
    }
    clearError();
    rejectedRef.current = false;
    const id = restoreId ?? crypto.randomUUID();
    attemptRef.current = { action: "message", id, text };
    setDraft("");
    void sendMessage({ id, role: "user", parts: [{ type: "text", text }] });
  }

  // Give the user their text back when the server rejected the message.
  useEffect(() => {
    if (!error || !rejectedRef.current) return;
    const attempt = attemptRef.current;
    if (attempt?.action !== "message") return;
    const saved = storedRef.current.some((m) => m.id === attempt.id);
    if (!saved) {
      setDraft((value) => value || attempt.text);
    }
  }, [error]);

  function retry() {
    if (busy) return;
    if (!navigator.onLine) {
      setOnline(false);
      return;
    }
    const attempt = attemptRef.current;
    const saved = storedRef.current;
    if (
      attempt?.action === "message" &&
      !saved.some((message) => message.id === attempt.id)
    ) {
      setMessages(saved);
      submit(attempt.text, attempt.id);
      return;
    }
    if (!threadRef.current) return;
    const last = saved[saved.length - 1];
    if (last?.role === "assistant") {
      const visible = last.parts;
      const pendingApproval = visible.some(
        (part) => record(part).state === "approval-requested",
      );
      if (pendingApproval) {
        clearError();
        return;
      }
    }
    clearError();
    rejectedRef.current = false;
    attemptRef.current = { action: "retry" };
    setMessages(saved);
    void sendMessage(undefined, { body: { action: "retry" } });
  }

  function decide(approvalId: string, approved: boolean) {
    if (busy || !threadRef.current) return;
    if (!navigator.onLine) {
      setOnline(false);
      return;
    }
    clearError();
    rejectedRef.current = false;
    attemptRef.current = { action: "approval", approvalId, approved };
    void sendMessage(undefined, {
      body: {
        action: "approval",
        approval: { id: approvalId, approved },
      },
    });
  }

  const citations = useMemo(() => collectCitations(messages), [messages]);
  const errorInfo = error ? parseChatError(error) : null;

  return (
    <div className="flex min-h-0 min-w-0 flex-1">
      <section
        className="flex min-h-0 min-w-0 flex-1 flex-col"
        aria-label="Research Copilot"
      >
        <div className="hidden items-center justify-between gap-3 border-b border-border px-6 py-3 md:flex">
          <h2 className="truncate font-display text-lg">
            {current?.thread.title ?? "New research"}
          </h2>
          <span className="font-mono text-[11px] text-muted-foreground">
            {current ? "Saved conversation" : "Research Copilot"}
          </span>
        </div>

        <MessageScroller contentKey={messages}>
          {messages.length === 0 ? (
            <div className="mx-auto flex min-h-full max-w-2xl flex-col justify-center py-6 sm:py-10">
              <div
                aria-hidden="true"
                className="mb-6 flex h-14 w-11 items-end justify-center rounded-t-full border border-border bg-card pb-2"
              >
                <span className="h-8 w-px bg-primary" />
              </div>
              <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
                01 — Start here
              </p>
              <h1 className="mt-3 font-display text-4xl leading-tight tracking-tight sm:text-5xl">
                Where should your research begin?
              </h1>
              <p className="mt-4 max-w-xl text-[15px] leading-7 text-muted-foreground">
                Ask about opportunities, deadlines, or whether you qualify. The
                copilot reads the OpenDoor catalogue and shows the source for
                each answer.
              </p>
              <div className="mt-8 grid gap-2">
                {SUGGESTED_PROMPTS.map((prompt, index) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => {
                      if (
                        prompt === "What am I missing for this scholarship?"
                      ) {
                        setDraft(`${prompt} `);
                        textareaRef.current?.focus();
                      } else {
                        submit(prompt);
                      }
                    }}
                    disabled={!online || busy}
                    className="group flex w-full items-center gap-3 rounded-lg border border-border bg-card px-4 py-3 text-left text-sm outline-none transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    <span className="font-mono text-xs text-muted-foreground">
                      0{index + 1}
                    </span>
                    <span className="flex-1">{prompt}</span>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground group-hover:text-primary"
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-7">
              {messages.map((message, messageIndex) => {
                if (message.role === "user") {
                  return (
                    <Message key={message.id} from="user">
                      <Bubble variant="user" className="max-w-[85%]">
                        {textOf(message)}
                      </Bubble>
                    </Message>
                  );
                }
                const groups: (
                  | { kind: "trace"; parts: AnyPart[] }
                  | { kind: "part"; part: AnyPart }
                )[] = [];
                for (const raw of message.parts) {
                  const part = raw as unknown as AnyPart;
                  const name = toolNameOf(part);
                  if (name && !isSideEffectTool(name)) {
                    const previous = groups[groups.length - 1];
                    if (previous?.kind === "trace") previous.parts.push(part);
                    else groups.push({ kind: "trace", parts: [part] });
                  } else {
                    groups.push({ kind: "part", part });
                  }
                }
                const isLast = messageIndex === messageCount(messages) - 1;
                return (
                  <Message key={message.id} from="assistant">
                    <MessageContent>
                      {groups.map((group, index) => {
                        const key = `${message.id}-${index}`;
                        if (group.kind === "trace") {
                          return (
                            <ResearchTrace key={key} parts={group.parts} />
                          );
                        }
                        const part = group.part;
                        if (part.type === "text") {
                          return (
                            <Bubble key={key}>
                              <Markdown citations={citations}>
                                {String(part.text ?? "")}
                              </Markdown>
                            </Bubble>
                          );
                        }
                        const name = toolNameOf(part);
                        if (name && isSideEffectTool(name)) {
                          return (
                            <ResearchApproval
                              key={String(part.toolCallId ?? key)}
                              part={part}
                              waitingForDecisions={message.parts.some(
                                (item) =>
                                  record(item).state === "approval-requested",
                              )}
                              disabled={busy || !online}
                              onDecide={isLast ? decide : undefined}
                            />
                          );
                        }
                        if (part.type === "data-status") {
                          return (
                            <div
                              key={key}
                              className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2 text-sm"
                            >
                              <span>This response was interrupted.</span>
                              {isLast && !errorInfo && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={busy || !online}
                                  onClick={retry}
                                >
                                  <RotateCcw />
                                  Try again
                                </Button>
                              )}
                            </div>
                          );
                        }
                        return <Fragment key={key} />;
                      })}
                    </MessageContent>
                  </Message>
                );
              })}

              {status === "submitted" && (
                <output className="flex items-center gap-2 text-sm text-muted-foreground">
                  <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />
                  Looking into your question…
                </output>
              )}

              {!busy &&
                !errorInfo &&
                storedMessages[storedMessages.length - 1]?.role === "user" && (
                  <div className="rounded-lg border border-border bg-muted px-3 py-2 text-sm">
                    {current?.thread.lockUntil &&
                    current.thread.lockUntil > Date.now() ? (
                      <span>
                        A response is still being generated and will appear
                        here.
                      </span>
                    ) : (
                      <span className="flex flex-wrap items-center gap-2">
                        No answer was saved for your last message.
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={!online}
                          onClick={retry}
                        >
                          <RotateCcw />
                          Try again
                        </Button>
                      </span>
                    )}
                  </div>
                )}
            </div>
          )}
        </MessageScroller>

        <div className="border-t border-border bg-background px-3 py-3 sm:px-6 sm:py-4">
          <div className="mx-auto max-w-3xl space-y-2">
            {!online && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-border bg-muted p-3 text-sm"
              >
                <WifiOff
                  className="mt-0.5 size-4 shrink-0"
                  aria-hidden="true"
                />
                <p>
                  You're offline. Saved messages remain visible; reconnect to
                  continue.
                </p>
              </div>
            )}
            {errorInfo && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-destructive/40 bg-card p-3 text-sm"
              >
                <AlertCircle
                  className="mt-0.5 size-4 shrink-0 text-destructive"
                  aria-hidden="true"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{errorInfo.title}</p>
                  <p className="mt-0.5 text-muted-foreground">
                    {errorInfo.message}
                  </p>
                  {(errorInfo.retryAfter || errorInfo.requestId) && (
                    <p className="mt-1 font-mono text-[11px] text-muted-foreground [overflow-wrap:anywhere]">
                      {errorInfo.retryAfter
                        ? "Try again in " +
                          formatWait(errorInfo.retryAfter) +
                          ". "
                        : ""}
                      {errorInfo.requestId
                        ? `Request ${errorInfo.requestId}`
                        : ""}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-2">
                    {errorInfo.retryable && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={busy || !online}
                        onClick={retry}
                      >
                        <RotateCcw />
                        Try again
                      </Button>
                    )}
                    {errorInfo.code === "NOT_AUTHENTICATED" && (
                      <Link
                        href="/sign-in?next=/research"
                        className="text-sm text-secondary underline underline-offset-4"
                      >
                        Sign in
                      </Link>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => clearError()}
                    >
                      Dismiss
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {messages.length > 0 && !busy && (
              <fieldset
                className="flex gap-2 overflow-x-auto pb-1"
                aria-label="Suggested questions"
              >
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={!online}
                    onClick={() => {
                      setDraft(
                        prompt === "What am I missing for this scholarship?"
                          ? `${prompt} `
                          : prompt,
                      );
                      textareaRef.current?.focus();
                    }}
                    className="shrink-0 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted-foreground outline-none hover:border-primary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </fieldset>
            )}

            <PromptInput
              value={draft}
              onChange={setDraft}
              onSubmit={(text) => submit(text)}
              onStop={() => void stop()}
              busy={busy}
              disabled={!online}
              textareaRef={textareaRef}
            />
          </div>
        </div>
      </section>

      <aside
        aria-label="Sources in this conversation"
        className="hidden w-64 shrink-0 overflow-y-auto border-l border-border p-4 xl:block 2xl:w-72"
      >
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted-foreground">
          02 — Sources
        </p>
        {citations.length === 0 ? (
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Sources used in this conversation will appear here.
          </p>
        ) : (
          <ol className="mt-3 space-y-3">
            {citations.map((citation) => {
              const url = safeHttpUrl(citation.url);
              return (
                <li key={citation.id} className="border-b border-border pb-3">
                  <div className="flex gap-2">
                    <span className="font-mono text-xs text-[#96391f] dark:text-primary">
                      {citation.id.slice(1).padStart(2, "0")}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium leading-5">
                        {citation.opportunityTitle}
                      </p>
                      {citation.isDemo && (
                        <p className="mt-1 font-mono text-[10px] uppercase text-muted-foreground">
                          Demo record
                        </p>
                      )}
                      {url && (
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex max-w-full items-center gap-1 font-mono text-[11px] text-secondary underline-offset-4 hover:underline"
                        >
                          <span className="truncate">
                            {new URL(url).hostname}
                          </span>
                          <ExternalLink className="size-3 shrink-0" />
                        </a>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </aside>
    </div>
  );
}

function messageCount(messages: UIMessage[]) {
  return messages.length;
}

function formatWait(seconds: number) {
  if (seconds < 60) return `${seconds} seconds`;
  return `${Math.ceil(seconds / 60)} min`;
}

export function ResearchSkeleton() {
  return (
    <output
      className="flex flex-1 flex-col gap-4 p-6"
      aria-label="Loading research"
    >
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-20 w-full max-w-xl" />
      <Skeleton className="h-20 w-4/5 max-w-lg" />
      <div className="flex-1" />
      <Skeleton className="h-24 w-full" />
    </output>
  );
}
