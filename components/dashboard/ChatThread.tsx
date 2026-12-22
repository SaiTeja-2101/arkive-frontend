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
import { ArrowUpRight, Check, Copy, PanelRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { API_BASE, apiFetch, getAccessToken } from "@/lib/api";
import { consumeChatStream, type SourceRef } from "@/lib/chat-stream";
import { MarkdownAnswer } from "./MarkdownAnswer";
import { FileDetailModal } from "./FileDetailModal";
import { AtlasComposer } from "./AtlasComposer";
import type { AtlasSuggestion } from "@/lib/prompt-suggestions";
import { AtlasLabel, AtlasNavigation, AtlasStart } from "./AtlasStart";
import { FileGlyph } from "./FileGlyph";
import { formatBytes, kindForName, type FileItem } from "./data";
import { triggerChatListRefresh } from "./chat-history-bus";
import { FileChatNotice, FileChatSource, type FileChatScope } from "./FileChatSource";
import { PdfSourcePanel } from "./PdfSourcePanel";

const EASE = [0.25, 0.1, 0.25, 1] as const;

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: SourceRef[] | null;
  createdAt: string;
};


const FILE_CHAT_ERRORS: Record<string, string> = {
  rate_limited: "You’ve reached the Atlas request limit. Wait a little before trying again.",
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
  suggestions,
  scope = null,
}: {
  chatId: string;
  title: string;
  initialMessages: ChatMessage[];
  initialQuestion: string | null;
  suggestions?: AtlasSuggestion[];
  scope?: FileChatScope | null;
}) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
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
  }, [scoped, pdfSource]);

  useEffect(() => {
    if (scopeStatus !== "file_processing") return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [router, scopeStatus]);

  const [title, setTitle] = useState(initialTitle);
  const [serverTitle, setServerTitle] = useState(initialTitle);
  if (initialTitle !== serverTitle) {
    setServerTitle(initialTitle);
    setTitle(initialTitle);
  }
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
    if (!el || messages.length === 0) return;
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
    if (messages.length === 0 && !inflight && window.matchMedia("(min-width: 768px)").matches) {
      inputRef.current?.focus({ preventScroll: true });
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
                    if (t && t !== "New chat" && titleRef.current === "New chat") {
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
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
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
        setTitle(title);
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

  const start = showEmptyState && !fileBlocked;
  const composer = <AtlasComposer inputRef={inputRef} draft={draft} onChange={setDraft}
    onKeyDown={onComposerKey} onSubmit={onSubmit} busy={isStreaming} blocked={fileBlocked}
    fileName={scope ? scope.name || title : undefined} followUp={!start} />;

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

  return (
    <div className="atlas-thread flex h-dvh min-w-0">
    <div className="atlas-conversation relative flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="atlas-topbar">
        <AtlasNavigation />
        <span className="atlas-brand"><AtlasLabel /><span aria-hidden="true">/</span></span>
        {scope ? (
          <div className="min-w-0 flex-1">
            <p title={scope.name ?? undefined} className="truncate font-heading text-sm font-semibold text-heading">{scope.name ?? title}</p>
            <p className="workspace-meta">File chat</p>
          </div>
        ) : editingTitle ? (
          <form onSubmit={commitTitle} className="min-w-0 flex-1">
            <input
              aria-label="Chat title"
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
            className="workspace-button workspace-icon @min-[760px]:hidden"
          >
            <PanelRight size={17} aria-hidden />
          </button>
        )}
        {!scoped && meta.turns > 0 && (
          <span className="atlas-count workspace-meta shrink-0 tabular-nums">
            {meta.turns} {meta.turns === 1 ? "question" : "questions"}
            {meta.sources > 0 && ` · ${meta.sources} ${meta.sources === 1 ? "file" : "files"}`}
          </span>
        )}
      </header>

      {/* Scrollable body */}
      <div ref={scrollerRef} onScroll={onScroll} className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className={start ? "atlas-scroll" : "atlas-messages mx-auto w-full max-w-[760px]"}>
          {scope && scope.status !== "ready" && <FileChatNotice status={scope.status} />}
          {start && (
            <AtlasStart suggestions={suggestions} fileName={scope ? scope.name || title : undefined}
              onPick={(question) => { setDraft(""); void send(question); }}>
              {composer}
            </AtlasStart>
          )}

          {messages.length > 0 && (
            <div className="flex flex-col gap-8">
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
                messages.length === 0 ? "mt-0" : "mt-8",
              )}
            >
              {/* User message */}
              {!retryingSavedQuestion && (
                <Question text={inflight.question} />
              )}

              {/* Three states: error, pre-delta reading, streaming answer */}
              {inflight.error ? (
                <div role="alert" className="workspace-panel px-4 py-3">
                  <p className="font-body text-[14px] text-fg">
                    {inflight.error}
                  </p>
                  <button
                    type="button"
                    onClick={() => send(inflight.question)}
                    disabled={fileBlocked}
                    className="workspace-button mt-3"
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

      {!start && <footer className="atlas-footer">
        <div className="mx-auto w-full max-w-[760px]">{composer}</div>
      </footer>}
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
  const sources = assistant?.sources ?? [];
  function showEvidence(source: SourceRef) {
    if (source.pageNumber) onShowPdfSource({ ...source, pageNumber: source.pageNumber });
    else if (onShowPassage) onShowPassage(source);
    else onOpenSource?.(source);
  }

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {user && <Question text={user.content} />}
      {assistant && (
        <article className="min-w-0">
          <div className="mb-2 flex items-center justify-between gap-3">
            <AtlasLabel />
            {!streaming && <CopyAnswer text={assistant.content} />}
          </div>
          <div className="atlas-answer wrap-anywhere">
            <MarkdownAnswer text={assistant.content} sources={sources} streaming={streaming}
              onJumpToSource={(id) => {
                const source = sources.find((entry) => entry.id === id);
                if (source) showEvidence(source);
              }} />
          </div>
          {sources.length > 0 && !streaming && (
            <div className="mt-5">
              <h3 className="mb-2 text-[13px] font-semibold">Sources <span className="workspace-meta ml-1">{sources.length}</span></h3>
              <ul className="workspace-panel divide-y divide-line">
                {sources.map((source) => (
                  <li key={source.id}>
                    <button type="button" onClick={() => showEvidence(source)}
                      title={source.name}
                      className="atlas-reference flex w-full min-w-0 items-center gap-2.5 rounded-lg p-3 text-left transition-colors duration-150 hover:bg-card">
                      <span className="workspace-meta min-w-4 text-center tabular-nums">{source.id}</span>
                      <FileGlyph name={source.name} size={24} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium">{source.name}</span>
                        <span className="workspace-meta block truncate">
                          {source.pageNumber ? <span className="workspace-link">Page {source.pageNumber}</span>
                            : onShowPassage ? "View passage" : "Open file"}
                          {typeof source.size === "number" && " · " + formatBytes(source.size)}
                        </span>
                      </span>
                      <ArrowUpRight size={15} aria-hidden="true" className="shrink-0 text-muted" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      )}
    </div>
  );
}

function Question({ text }: { text: string }) {
  return <p className="workspace-question ml-auto whitespace-pre-wrap wrap-anywhere text-sm leading-6">
    {text}
  </p>;
}

function CopyAnswer({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "error">("idle");
  useEffect(() => {
    if (state === "idle") return;
    const timeout = setTimeout(() => setState("idle"), 2500);
    return () => clearTimeout(timeout);
  }, [state]);
  return (
    <button type="button" className="workspace-button workspace-quiet atlas-copy" aria-label="Copy answer"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState("copied");
        } catch { setState("error"); }
      }}>
      {state === "copied" ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />}
      <span aria-live="polite">{state === "error" ? "Copy failed" : state === "copied" ? "Copied" : "Copy"}</span>
    </button>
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
/* Streaming progress                                                         */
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
      <div><AtlasLabel /></div>
      <div role="status" className="mt-3 inline-flex items-center gap-3">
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
