"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { PanelRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { API_BASE, apiFetch, getAccessToken } from "@/lib/api";
import { consumeChatStream, type SourceRef } from "@/lib/chat-stream";
import { MarkdownAnswer } from "./MarkdownAnswer";
import { FileDetailModal } from "./FileDetailModal";
import { FileTile } from "./FileBrowser";
import { formatBytes, kindForName, type FileItem } from "./data";
import { triggerChatListRefresh } from "./chat-history-bus";
import { useAskMobile } from "./AskShell";
import { FileChatEmpty, FileChatNotice, FileChatSource, type FileChatScope } from "./FileChatSource";
import { PdfSourcePanel } from "./PdfSourcePanel";

const EASE = [0.25, 0.1, 0.25, 1] as const;

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: SourceRef[] | null;
  createdAt: string;
};

const DEFAULT_SUGGESTIONS = [
  "Summarize my most recent file in two sentences.",
  "What programming languages am I familiar with?",
  "Which files mention deadlines or due dates?",
];

const FILE_CHAT_ERRORS: Record<string, string> = {
  ai_daily_limit: "Today’s AI allowance is used up. Try again after the daily reset.",
  ai_unavailable: "AI is temporarily unavailable. Try your question again in a moment.",
  file_unavailable: "This file is unavailable.",
  file_processing: "This file is still processing.",
  file_processing_failed: "Arkive couldn’t finish processing this file.",
  file_no_text: "Arkive couldn’t extract text from this file.",
  file_changed: "This file changed while Atlas was answering. Check its current status and try again.",
  chat_changed: "Another message was added to this chat. Try your question again.",
};

/* -------------------------------------------------------------------------- */
/* ChatThread — right column of /dashboard/ask/[chatId]                        */
/* -------------------------------------------------------------------------- */

export function ChatThread({
  chatId,
  title: initialTitle,
  initialMessages,
  initialQuestion,
  suggestions = DEFAULT_SUGGESTIONS,
  scope = null,
}: {
  chatId: string;
  title: string;
  initialMessages: ChatMessage[];
  initialQuestion: string | null;
  suggestions?: string[];
  scope?: FileChatScope | null;
}) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const askMobile = useAskMobile();
  const scoped = scope !== null;
  const scopeStatus = scope?.status;
  const fileBlocked = scoped && scopeStatus !== "ready";
  const [passage, setPassage] = useState<SourceRef | null>(null);
  const [pdfSource, setPdfSource] = useState<(SourceRef & { pageNumber: number }) | null>(null);
  const citationTrigger = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const showFileSource = useCallback((source?: SourceRef) => {
    if (source) setPassage(source);
    if (!panelRef.current?.getClientRects().length && !dialogRef.current?.open) {
      dialogRef.current?.showModal();
    }
  }, []);

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const observer = new ResizeObserver(() => {
      if (panel.getClientRects().length && dialogRef.current?.open) dialogRef.current.close();
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [scoped]);

  useEffect(() => {
    if (scopeStatus !== "file_processing") return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [router, scopeStatus]);

  const [title, setTitle] = useState(initialTitle);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(initialTitle);
  const titleInputRef = useRef<HTMLInputElement>(null);
  // Latest title, readable inside the streaming callback without re-creating it.
  const titleRef = useRef(initialTitle);
  useEffect(() => {
    titleRef.current = title;
  }, [title]);

  // A clicked source opens in the file viewer (reuses the dashboard modal).
  const [sourceFile, setSourceFile] = useState<FileItem | null>(null);
  const openSource = useCallback((s: SourceRef) => {
    setSourceFile({
      id: s.fileId,
      name: s.name,
      kind: kindForName(s.name),
      size: "",
      opened: "",
    });
  }, []);

  function openPdfSource(source: SourceRef & { pageNumber: number }) {
    citationTrigger.current = window.document.activeElement instanceof HTMLElement ? window.document.activeElement : null;
    dialogRef.current?.close();
    setPdfSource(source);
  }

  function closePdfSource() {
    setPdfSource(null);
    requestAnimationFrame(() => citationTrigger.current?.focus({ preventScroll: true }));
  }

  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [inflight, setInflight] = useState<{
    question: string;
    answer: string;
    sources: SourceRef[];
    error: string | null;
  } | null>(null);

  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const initialFiredRef = useRef(false);

  // Streaming display buffer — decouples what's shown from how the network
  // delivers tokens, so a bursty multi-token delta reveals smoothly instead of
  // dumping. `rawAnswerRef` holds everything received; `displayedLenRef` is how
  // much we've revealed; a single rAF loop (`pump`) eases the two together and
  // also eases the scroll, instead of hard-snapping per token.
  const rawAnswerRef = useRef("");
  const displayedLenRef = useRef(0);
  const rafRef = useRef<number | null>(null);
  const streamingActiveRef = useRef(false);

  const isStreaming = inflight !== null && inflight.error === null;

  // Track whether the user is near the bottom so streaming doesn't yank them
  // back up if they've scrolled away to read something.
  const nearBottomRef = useRef(true);
  const onScroll = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    nearBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < 160;
  }, []);

  // New message pair → one smooth scroll to the bottom.
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: reduceMotion ? "auto" : "smooth" });
  }, [messages.length, reduceMotion]);

  // rAF pump: reveal buffered text at an eased pace + gently follow the bottom.
  const pump = useCallback(() => {
    const el = scrollerRef.current;
    const target = rawAnswerRef.current.length;
    const cur = displayedLenRef.current;
    if (cur < target) {
      // Reveal ~22% of the remaining gap each frame (min 2 chars) — fast enough
      // to stay near-live, smooth enough to absorb bursty deltas.
      const step = Math.max(2, Math.ceil((target - cur) * 0.22));
      displayedLenRef.current = Math.min(target, cur + step);
      const shown = rawAnswerRef.current.slice(0, displayedLenRef.current);
      setInflight((s) => (s && s.error === null ? { ...s, answer: shown } : s));
    }
    if (el && nearBottomRef.current) {
      const bottom = el.scrollHeight - el.clientHeight;
      const next = el.scrollTop + (bottom - el.scrollTop) * 0.2;
      el.scrollTop = bottom - next < 1 ? bottom : next;
    }
    if (
      displayedLenRef.current < rawAnswerRef.current.length ||
      streamingActiveRef.current
    ) {
      rafRef.current = requestAnimationFrame(pump);
    } else {
      rafRef.current = null;
    }
  }, []);

  const ensurePump = useCallback(() => {
    if (rafRef.current == null) rafRef.current = requestAnimationFrame(pump);
  }, [pump]);

  // Cancel any in-flight rAF on unmount.
  useEffect(() => {
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // Focus the composer when there are no messages yet.
  useEffect(() => {
    if (messages.length === 0 && !inflight) {
      inputRef.current?.focus();
    }
  }, [messages.length, inflight]);

  // Auto-grow textarea: shrink to "auto" so scrollHeight reflects content,
  // then snap to scrollHeight up to a cap. Overflow only kicks in past the cap.
  const COMPOSER_MIN = 24;
  const COMPOSER_MAX = 240;
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(Math.max(el.scrollHeight, COMPOSER_MIN), COMPOSER_MAX);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > COMPOSER_MAX ? "auto" : "hidden";
  }, [draft]);

  // We intentionally do NOT abort the in-flight stream on unmount.
  // React 19 strict mode runs a fake unmount/remount cycle in dev, which would
  // cancel the auto-fired initial question before it had a chance to land —
  // leaving orphan chats with no messages. The next call to `send()` already
  // aborts whatever was previously in flight (see the top of `send`), so
  // request cancellation still happens at every place it actually needs to.

  /* ------------------------------------------------------------------ send */

  const send = useCallback(
    async (q: string) => {
      const trimmed = q.trim();
      if (!trimmed || fileBlocked || streamingActiveRef.current) return;

      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      // Local accumulators — single source of truth for this send call.
      // We do NOT nest setMessages inside a setInflight updater because React 19
      // strict mode replays updater functions, which would re-append the pair.
      let answer = "";
      let sources: SourceRef[] = [];

      // Reset the streaming display buffer for this turn.
      rawAnswerRef.current = "";
      displayedLenRef.current = 0;
      streamingActiveRef.current = true;

      setInflight({
        question: trimmed,
        answer: "",
        sources: [],
        error: null,
      });

      try {
        const token = await getAccessToken();
        const res = await fetch(
          `${API_BASE}/api/chats/${chatId}/messages`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({ content: trimmed }),
            signal: ctrl.signal,
          },
        );

        if (!res.ok || !res.body) {
          if (scoped) {
            const body = await res.json().catch(() => null) as { error?: string } | null;
            if (body?.error === "chat_changed") {
              const latest = await apiFetch<{ messages: ChatMessage[] }>(`/api/chats/${chatId}`).catch(() => null);
              if (latest) setMessages(latest.messages);
            }
            if (body?.error?.startsWith("file_")) router.refresh();
            throw new Error(FILE_CHAT_ERRORS[body?.error ?? ""] ?? "Atlas couldn’t answer. Try again.");
          }
          const text = await res.text().catch(() => "");
          throw new Error(`HTTP ${res.status} ${text}`.trim());
        }

        for await (const ev of consumeChatStream(res.body)) {
          if (ctrl.signal.aborted) {
            streamingActiveRef.current = false;
            return;
          }
          if (ev.type === "sources") {
            sources = ev.sources;
            setInflight((s) => (s ? { ...s, sources } : s));
          } else if (ev.type === "delta") {
            answer += ev.text;
            rawAnswerRef.current = answer;
            if (reduceMotion) {
              // No typewriter under reduced motion — show text as it arrives.
              displayedLenRef.current = answer.length;
              setInflight((s) => (s ? { ...s, answer } : s));
              const el = scrollerRef.current;
              if (el && nearBottomRef.current) el.scrollTop = el.scrollHeight;
            } else {
              ensurePump();
            }
          } else if (ev.type === "error") {
            streamingActiveRef.current = false;
            setInflight((current) => current ? { ...current, error: ev.message } : current);
            return;
          } else if (ev.type === "done") {
            streamingActiveRef.current = false;
            const now = new Date().toISOString();
            const userMsg: ChatMessage = {
              id:
                typeof crypto !== "undefined" && crypto.randomUUID
                  ? crypto.randomUUID()
                  : `local-u-${Date.now()}-${Math.random()}`,
              role: "user",
              content: trimmed,
              sources: null,
              createdAt: now,
            };
            const assistantMsg: ChatMessage = {
              id:
                typeof crypto !== "undefined" && crypto.randomUUID
                  ? crypto.randomUUID()
                  : `local-a-${Date.now()}-${Math.random()}`,
              role: "assistant",
              content: answer,
              sources,
              createdAt: now,
            };
            setMessages((prev) => {
              const last = prev.at(-1);
              return !scoped && last?.role === "user" && last.content === trimmed
                ? [...prev, assistantMsg]
                : [...prev, userMsg, assistantMsg];
            });
            setInflight(null);
            triggerChatListRefresh();
            // Refresh the header once the server names a new chat.
            if (!scoped && titleRef.current === "New chat") {
              void (async () => {
                for (let i = 0; i < 8; i++) {
                  await new Promise((r) => setTimeout(r, 1500));
                  try {
                    const body = await apiFetch<{ chat: { title: string } }>(
                      `/api/chats/${chatId}`,
                    );
                    const t = body.chat?.title;
                    if (t && t !== "New chat") {
                      setTitle(t);
                      triggerChatListRefresh();
                      return;
                    }
                  } catch {
                    /* transient — keep polling */
                  }
                }
              })();
            }
            return;
          }
        }
        throw new Error("The answer was interrupted. Try again.");
      } catch (err) {
        streamingActiveRef.current = false;
        if ((err as Error).name === "AbortError") return;
        console.error("[chat] send failed", err);
        setInflight((s) =>
          s ? { ...s, error: (err as Error).message ?? "Failed" } : s,
        );
      }
    },
    [chatId, reduceMotion, ensurePump, fileBlocked, router, scoped],
  );

  // Auto-fire initial question once (from `?q=` query param when arriving
  // from the empty-state new-chat composer).
  useEffect(() => {
    if (initialFiredRef.current) return;
    if (!initialQuestion || scoped) return;
    if (initialMessages.length > 0) return;
    initialFiredRef.current = true;
    // Strip the q param so reloading doesn't replay it.
    router.replace(`/dashboard/ask/${chatId}`);
    void send(initialQuestion);
  }, [initialQuestion, initialMessages.length, chatId, scoped, send, router]);

  /* ----------------------------------------------------------------- form */

  const onSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      if (isStreaming) return;
      const q = draft;
      setDraft("");
      void send(q);
    },
    [draft, isStreaming, send],
  );

  const onComposerKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming) {
        const q = draft;
        setDraft("");
        void send(q);
      }
    }
  };

  /* --------------------------------------------------------------- title */

  useEffect(() => {
    if (editingTitle) {
      setTitleDraft(title);
      const t = window.setTimeout(() => titleInputRef.current?.select(), 30);
      return () => window.clearTimeout(t);
    }
  }, [editingTitle, title]);

  const commitTitle = useCallback(
    async (e?: FormEvent) => {
      e?.preventDefault();
      const trimmed = titleDraft.trim().slice(0, 120);
      setEditingTitle(false);
      if (!trimmed || trimmed === title) return;
      setTitle(trimmed);
      try {
        await apiFetch(`/api/chats/${chatId}`, {
          method: "PATCH",
          body: JSON.stringify({ title: trimmed }),
        });
        triggerChatListRefresh();
      } catch (err) {
        console.error("[chat] rename failed", err);
      }
    },
    [titleDraft, title, chatId],
  );

  const onTitleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setEditingTitle(false);
      setTitleDraft(title);
    }
  };

  /* --------------------------------------------------------------- view */

  const showEmptyState = messages.length === 0 && !inflight;
  const lastMessage = messages.at(-1);
  const retryingSavedQuestion = !scoped && lastMessage?.role === "user" && lastMessage.content === inflight?.question;

  // Aggregate context for the title-bar metadata strip:
  //   N turns  = number of user messages in this chat
  //   M sources = unique file IDs across all assistant messages' sources
  const meta = useMemo(() => {
    const turns = messages.filter((m) => m.role === "user").length;
    const files = new Set<string>();
    for (const m of messages) {
      if (m.role === "assistant" && m.sources) {
        for (const s of m.sources) files.add(s.fileId);
      }
    }
    return { turns, sources: files.size };
  }, [messages]);

  const metaLabel = meta.turns === 0
    ? null
    : meta.sources === 0
      ? `${meta.turns} turn${meta.turns === 1 ? "" : "s"}`
      : `${meta.turns} turn${meta.turns === 1 ? "" : "s"} · ${meta.sources} source${meta.sources === 1 ? "" : "s"}`;

  return (
    <div className="flex h-dvh min-w-0">
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      {/* Ambient sage glow at the top of the conversation surface */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[420px]"
        style={{
          backgroundImage:
            "radial-gradient(60% 60% at 50% 0%, color-mix(in oklab, var(--accent) 6%, transparent), transparent 75%)",
        }}
      />

      {/* Title bar */}
      <div className="relative z-10 flex h-[57px] shrink-0 items-center gap-2 border-b border-line/70 bg-bg/85 px-3 sm:px-6 backdrop-blur-xl">
        {askMobile && (
          <>
            <button
              type="button"
              onClick={askMobile.openSidebar}
              aria-label="Open menu"
              className="md:hidden inline-grid h-9 w-9 place-items-center rounded-md text-fg transition-colors hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40 outline-none"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <button
              type="button"
              onClick={askMobile.openHistory}
              aria-label="Open chats"
              className="md:hidden inline-grid h-9 w-9 place-items-center rounded-md text-fg transition-colors hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40 outline-none"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 6h12M4 12h10M4 18h7" />
              </svg>
            </button>
          </>
        )}
        <span className={cn("inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-muted", scoped && "hidden sm:inline-flex")}>
          <SparkGlyph className="h-3 w-3 text-accent" />
          Atlas
        </span>
        <span aria-hidden className={cn("text-muted", scoped && "hidden sm:inline")}>
          /
        </span>
        {scope ? (
          <div className="min-w-0 flex-1">
            <p title={scope.name ?? undefined} className="truncate font-heading text-sm font-semibold text-heading">{scope.name ?? title}</p>
            <p className="text-[11px] text-muted">Asking this file</p>
          </div>
        ) : editingTitle ? (
          <form onSubmit={commitTitle} className="flex-1">
            <input
              ref={titleInputRef}
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => commitTitle()}
              onKeyDown={onTitleKey}
              className={cn(
                "w-full rounded bg-bg/60 px-1.5 py-0.5 outline-none",
                "font-heading text-[15px] font-semibold tracking-[-0.012em] text-heading",
                "ring-1 ring-accent/40",
              )}
            />
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setEditingTitle(true)}
            className={cn(
              "min-w-0 flex-1 truncate text-left outline-none",
              "font-heading text-[15px] font-semibold tracking-[-0.012em] text-heading",
              "transition-colors duration-150 hover:text-accent",
              "focus-visible:text-accent",
            )}
            title="Rename"
          >
            {title}
          </button>
        )}
        {scoped && (
          <button
            type="button"
            title="View source"
            aria-label="View source"
            onClick={() => showFileSource()}
            className="grid size-9 shrink-0 place-items-center rounded-lg border border-line text-accent hover:bg-card focus-visible:outline-2 focus-visible:outline-accent @min-[760px]:hidden"
          >
            <PanelRight size={17} aria-hidden />
          </button>
        )}
        {!scoped && metaLabel && (
          <span
            aria-label="Conversation context"
            className={cn(
              "shrink-0 font-mono text-[11px] tabular-nums tracking-tight text-muted",
              "hidden md:inline",
            )}
          >
            {metaLabel}
          </span>
        )}
      </div>

      {/* Scrollable body */}
      <div ref={scrollerRef} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="mx-auto w-full max-w-[760px] px-5 pb-12 pt-7 sm:px-8 sm:pt-10">
          {scope && scope.status !== "ready" && <FileChatNotice status={scope.status} />}
          {showEmptyState && scoped && !fileBlocked && (
            <FileChatEmpty onSummarize={() => void send("Summarize this file")} />
          )}
          {showEmptyState && !scoped && (
            <EmptyState
              onPick={(q) => {
                setDraft("");
                void send(q);
              }}
            />
          )}

          {messages.length > 0 && (
            <div className="flex flex-col gap-12">
              {pairMessages(messages).map((pair, i) => (
                <MessagePair
                  key={pair.user?.id ?? pair.assistant?.id ?? i}
                  user={pair.user}
                  assistant={pair.assistant}
                  streaming={false}
                  onOpenSource={openSource}
                  onShowPassage={scoped ? showFileSource : undefined}
                  onShowPdfSource={openPdfSource}
                />
              ))}
            </div>
          )}

          {inflight && (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              className={cn(
                "flex flex-col gap-6",
                messages.length === 0 ? "mt-0" : "mt-12",
              )}
            >
              {/* User message */}
              {!retryingSavedQuestion && (
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
                    You asked
                  </p>
                  <p className="mt-2 whitespace-pre-wrap font-body text-[15px] leading-[1.55] text-heading">
                    {inflight.question}
                  </p>
                </div>
              )}

              {/* Three states: error, pre-delta reading, streaming answer */}
              {inflight.error ? (
                <div role="alert" className="rounded-lg border border-line bg-card/60 px-4 py-3">
                  <p className="font-body text-[14px] text-fg">
                    {inflight.error}
                  </p>
                  <button
                    type="button"
                    onClick={() => send(inflight.question)}
                    disabled={fileBlocked}
                    className={cn(
                      "mt-3 inline-flex h-8 items-center rounded-full px-3 outline-none",
                      "bg-accent font-body text-[12.5px] font-medium text-accent-on",
                      "transition-colors duration-200 hover:bg-accent-hover",
                      "focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50",
                    )}
                  >
                    Try again
                  </button>
                </div>
              ) : inflight.answer === "" ? (
                <ReadingIndicator
                  stage={inflight.sources.length === 0 ? "retrieving" : "composing"}
                  scoped={scoped}
                />
              ) : (
                <MessagePair
                  user={null}
                  assistant={{
                    id: "live-a",
                    role: "assistant",
                    content: inflight.answer,
                    sources: inflight.sources,
                    createdAt: "",
                  }}
                  streaming
                  onOpenSource={openSource}
                  onShowPassage={scoped ? showFileSource : undefined}
                  onShowPdfSource={openPdfSource}
                />
              )}
            </motion.div>
          )}
        </div>
      </div>

      {/* Composer */}
      <form
        onSubmit={onSubmit}
        className="shrink-0 border-t border-line/70 bg-bg/80 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl sm:px-6 sm:pt-4"
      >
        <div className="mx-auto w-full max-w-[760px]">
          <div
            className={cn(
              "flex items-end gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5",
              "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_5%,transparent)_inset,0_12px_28px_-22px_rgba(0,0,0,0.4)]",
              "transition-[border-color,box-shadow] duration-200",
              "focus-within:border-accent-border focus-within:ring-2 focus-within:ring-accent/15",
            )}
          >
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onComposerKey}
              aria-label={scoped ? "Ask about this file" : "Ask Atlas"}
              maxLength={2000}
              placeholder={
                fileBlocked ? "Questions are unavailable for this file"
                : scoped ? "Ask about this file…"
                : messages.length === 0 && !inflight
                  ? "Ask anything about your files…"
                  : "Ask a follow-up…"
              }
              rows={1}
              disabled={isStreaming || fileBlocked}
              style={{ overflowY: "hidden" }}
              className={cn(
                "min-w-0 flex-1 resize-none bg-transparent outline-none",
                "font-body text-[14.5px] leading-[1.5] tracking-[-0.005em] text-heading",
                "placeholder:text-muted",
              )}
            />
            <motion.button
              type="submit"
              disabled={fileBlocked || isStreaming || !draft.trim()}
              whileTap={reduceMotion ? undefined : { scale: 0.96 }}
              transition={{ duration: 0.14, ease: EASE }}
              aria-label="Send"
              className={cn(
                "inline-grid h-8 w-8 place-items-center rounded-md outline-none",
                "bg-accent text-accent-on transition-colors duration-200",
                "hover:bg-accent-hover",
                "disabled:cursor-not-allowed disabled:bg-card disabled:text-muted",
                "focus-visible:ring-2 focus-visible:ring-accent/50",
              )}
            >
              {isStreaming ? (
                <span
                  aria-hidden
                  className="block h-3 w-3 animate-spin rounded-full border border-current border-t-transparent"
                />
              ) : (
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              )}
            </motion.button>
          </div>
          <p className="mt-2 hidden font-mono text-[10.5px] tracking-tight text-muted sm:block">
            Enter to send · Shift+Enter for newline
          </p>
        </div>
      </form>
    </div>

      {scope && !pdfSource && (
        <FileChatSource
          scope={scope}
          passage={passage}
          panelRef={panelRef}
          dialogRef={dialogRef}
          onOpenFile={() => {
            dialogRef.current?.close();
            openSource({
              id: 0,
              fileId: scope.fileId,
              name: scope.name ?? title,
              snippets: [],
            });
          }}
        />
      )}
      {pdfSource && <PdfSourcePanel source={pdfSource} onClose={closePdfSource} onOpen={() => {
        setPdfSource(null);
        openSource(pdfSource);
      }} />}

      {/* Source viewer — clicking a cited source opens the real file */}
      <FileDetailModal
        open={sourceFile !== null}
        file={sourceFile}
        onClose={() => setSourceFile(null)}
        collections={[]}
        onMembershipChanged={() => {}}
      />
    </div>
  );

  /* --------------------------- inline empty state ---------------------- */

  function EmptyState({ onPick }: { onPick: (q: string) => void }) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
          Atlas
        </p>
        <h2 className="mt-3 max-w-[520px] font-heading text-[28px] font-semibold leading-[1.15] tracking-[-0.022em] text-heading md:text-[32px]">
          Ask anything about your{" "}
          <span className="font-serif font-normal italic text-accent">
            files.
          </span>
        </h2>
        <p className="mt-3 max-w-[460px] font-body text-[14.5px] leading-[1.65] text-fg">
          Atlas reads across your uploads and answers with sources you can
          jump to.
        </p>
        <div className="mt-8 flex w-full max-w-[520px] flex-col gap-1">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onPick(s)}
              className={cn(
                "group flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left outline-none",
                "border border-line/70 bg-card/40",
                "transition-colors duration-200 hover:border-line-strong hover:bg-card",
                "focus-visible:ring-2 focus-visible:ring-accent/40",
              )}
            >
              <span
                aria-hidden
                className="grid h-[22px] w-[22px] shrink-0 place-items-center rounded-md border border-line bg-card text-muted transition-colors group-hover:border-accent-border group-hover:text-accent"
              >
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 9.5a3 3 0 1 1 5 2.4c-.9.7-1.5 1.3-1.5 2.6" />
                  <circle cx="12" cy="17.5" r="0.6" fill="currentColor" stroke="none" />
                </svg>
              </span>
              <span className="font-body text-[13.5px] tracking-[-0.003em] text-fg group-hover:text-heading">
                {s}
              </span>
            </button>
          ))}
        </div>
      </div>
    );
  }
}

/* -------------------------------------------------------------------------- */
/* Single user → assistant pair, with sources inline below the answer.         */
/* -------------------------------------------------------------------------- */

function MessagePair({
  user,
  assistant,
  streaming,
  onOpenSource,
  onShowPassage,
  onShowPdfSource,
}: {
  user: ChatMessage | null;
  assistant: ChatMessage | null;
  streaming: boolean;
  onOpenSource?: (s: SourceRef) => void;
  onShowPassage?: (s: SourceRef) => void;
  onShowPdfSource: (source: SourceRef & { pageNumber: number }) => void;
}) {
  const sourceRefs = useRef<Map<number, HTMLLIElement>>(new Map());
  const jumpToSource = useCallback((id: number) => {
    sourceRefs.current.get(id)?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, []);

  return (
    <div className="flex flex-col gap-6">
      {user && (
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            You asked
          </p>
          <p className="mt-2 whitespace-pre-wrap font-body text-[15px] leading-[1.55] text-heading">
            {user.content}
          </p>
        </div>
      )}

      {assistant && (
        <div>
          <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            <SparkGlyph className="h-3 w-3 text-accent" />
            Atlas
          </p>
          <div className="mt-2">
            <MarkdownAnswer
              text={assistant.content}
              sources={assistant.sources ?? []}
              onJumpToSource={(id) => {
                const source = assistant.sources?.find((item) => item.id === id);
                if (source?.pageNumber) onShowPdfSource({ ...source, pageNumber: source.pageNumber });
                else if (source && onShowPassage) onShowPassage(source);
                else jumpToSource(id);
              }}
              streaming={streaming}
            />
          </div>

          {!onShowPassage && assistant.sources && assistant.sources.length > 0 && (
            <div className="mt-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
                Sources{" "}
                <span className="text-fg/70">· {assistant.sources.length}</span>
              </p>
              <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {assistant.sources.map((s) => {
                  const meta = [
                    kindForName(s.name),
                    s.pageNumber ? "Page " + s.pageNumber : null,
                    typeof s.size === "number" ? formatBytes(s.size) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <li
                      key={s.id}
                      ref={(el) => {
                        if (el) sourceRefs.current.set(s.id, el);
                        else sourceRefs.current.delete(s.id);
                      }}
                      className="h-full"
                    >
                      <button
                        type="button"
                        onClick={() => s.pageNumber ? onShowPdfSource({ ...s, pageNumber: s.pageNumber }) : onOpenSource?.(s)}
                        title={`Open ${s.name}`}
                        className={cn(
                          "group flex h-full w-full flex-col gap-2.5 rounded-xl p-3.5 text-left outline-none",
                          "border border-line bg-card/45",
                          "transition-[border-color,background-color,transform] duration-200",
                          "hover:-translate-y-px hover:border-line-strong hover:bg-card",
                          "focus-visible:ring-2 focus-visible:ring-accent/40",
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <span className="grid h-[18px] min-w-[18px] place-items-center rounded-[5px] border border-accent-border bg-accent-subtle px-[3px] font-mono text-[10.5px] font-medium text-accent">
                            {s.id}
                          </span>
                          <FileTile kind={kindForName(s.name)} size={26} />
                          <span className="flex-1" />
                          <svg
                            aria-hidden
                            viewBox="0 0 24 24"
                            width="14"
                            height="14"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={1.7}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="shrink-0 text-muted opacity-0 transition-opacity duration-150 group-hover:opacity-100"
                          >
                            <path d="M7 17 17 7M9 7h8v8" />
                          </svg>
                        </div>
                        <div className="min-w-0">
                          <span className="block truncate font-mono text-[13px] tracking-[-0.002em] text-heading">
                            {s.name}
                          </span>
                          <span className="mt-1 block truncate font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted">
                            {meta}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Pair user + assistant messages in order. Persisted messages are stored as   */
/* a flat list; this groups them into [user, assistant] pairs for rendering.   */
/* -------------------------------------------------------------------------- */
function pairMessages(
  messages: ChatMessage[],
): { user: ChatMessage | null; assistant: ChatMessage | null }[] {
  const out: { user: ChatMessage | null; assistant: ChatMessage | null }[] = [];
  let pending: ChatMessage | null = null;
  for (const m of messages) {
    if (m.role === "user") {
      if (pending) out.push({ user: pending, assistant: null });
      pending = m;
    } else {
      out.push({ user: pending, assistant: m });
      pending = null;
    }
  }
  if (pending) out.push({ user: pending, assistant: null });
  return out;
}

/* -------------------------------------------------------------------------- */
/* Small inline constellation glyph — Atlas identity mark.                    */
/* -------------------------------------------------------------------------- */
function SparkGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3 L13.05 10.95 L21 12 L13.05 13.05 L12 21 L10.95 13.05 L3 12 L10.95 10.95 Z" />
      <circle cx="12" cy="12" r="0.85" fill="currentColor" stroke="none" />
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/* Reading indicator — shown between user submit and first answer delta.      */
/* Two stages so the user can see retrieval as a distinct step from compose.  */
/* -------------------------------------------------------------------------- */
function ReadingIndicator({
  stage,
  scoped,
}: {
  stage: "retrieving" | "composing";
  scoped: boolean;
}) {
  const label =
    stage === "retrieving"
      ? scoped ? "Atlas is reading this file…" : "Atlas is reading your files…"
      : "Composing answer…";
  return (
    <div>
      <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
        Atlas
      </p>
      <div className="mt-3 inline-flex items-center gap-3">
        <span className="inline-flex items-center gap-1.5" aria-hidden>
          <ReadingDot delay={0} />
          <ReadingDot delay={180} />
          <ReadingDot delay={360} />
        </span>
        <span className="font-body text-[14px] tracking-[-0.005em] text-fg">
          {label}
        </span>
      </div>
    </div>
  );
}

function ReadingDot({ delay }: { delay: number }) {
  return (
    <motion.span
      initial={{ opacity: 0.25, y: 0 }}
      animate={{ opacity: [0.25, 1, 0.25], y: [0, -2, 0] }}
      transition={{
        duration: 1.1,
        ease: "easeInOut",
        repeat: Infinity,
        delay: delay / 1000,
      }}
      className="inline-block h-1.5 w-1.5 rounded-full bg-accent/85"
    />
  );
}
