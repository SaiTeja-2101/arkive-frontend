"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { AtlasStart } from "./AtlasStart";
import { apiFetch } from "@/lib/api";
import { triggerChatListRefresh } from "./chat-history-bus";
import { useAskMobile } from "./AskShell";

const EASE = [0.25, 0.1, 0.25, 1] as const;

const DEFAULT_SUGGESTIONS = [
  "Summarize my most recent file in two sentences.",
  "What programming languages am I familiar with?",
  "Which files mention deadlines or due dates?",
];

/* -------------------------------------------------------------------------- */
/* EmptyAsk — shown at /dashboard/ask when the user has no chats yet.          */
/*                                                                             */
/* Submitting:                                                                 */
/*   1. POST /api/chats → returns { id }                                       */
/*   2. router.push(`/dashboard/ask/${id}?q=${encodeURIComponent(question)}`)  */
/*   3. ChatThread on that route auto-fires the message from ?q on mount       */
/* -------------------------------------------------------------------------- */

export function EmptyAsk({
  suggestions = DEFAULT_SUGGESTIONS,
}: {
  suggestions?: string[];
}) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const askMobile = useAskMobile();
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (window.matchMedia("(min-width: 768px)").matches) inputRef.current?.focus({ preventScroll: true });
  }, []);

  // Auto-grow textarea — same pattern as ChatThread.
  const COMPOSER_MIN = 28;
  const COMPOSER_MAX = 240;
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const next = Math.min(Math.max(el.scrollHeight, COMPOSER_MIN), COMPOSER_MAX);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > COMPOSER_MAX ? "auto" : "hidden";
  }, [draft]);

  const startChat = useCallback(
    async (question: string) => {
      const q = question.trim();
      if (!q || busy) return;
      setBusy(true);
      setFailed(false);
      try {
        const { id } = await apiFetch<{ id: string }>("/api/chats", {
          method: "POST",
          body: JSON.stringify({}),
        });
        triggerChatListRefresh();
        router.push(`/dashboard/ask/${id}?q=${encodeURIComponent(q)}`);
      } catch (err) {
        console.error("[ask] start chat failed", err);
        setBusy(false);
        setFailed(true);
      }
    },
    [busy, router],
  );

  const onSubmit = useCallback(
    (e: FormEvent) => {
      e.preventDefault();
      void startChat(draft);
    },
    [draft, startChat],
  );

  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      void startChat(draft);
    }
  };

  return (
    <div className="flex h-dvh min-w-0 flex-col">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b border-line bg-surface px-4 sm:px-6">
        {askMobile && (
          <>
            <button
              type="button"
              onClick={askMobile.openSidebar}
              aria-label="Open menu"
              className="workspace-button workspace-icon md:hidden"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
            <button
              type="button"
              onClick={askMobile.openHistory}
              aria-label="Open chats"
              className="workspace-button workspace-icon lg:hidden"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 6h12M4 12h10M4 18h7" />
              </svg>
            </button>
          </>
        )}
        <span className="text-[13px] font-semibold">Atlas</span>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-8">
        <AtlasStart suggestions={suggestions} busy={busy} onPick={(question) => void startChat(question)}>
          <form onSubmit={onSubmit}>
            <div className="workspace-composer">
              <textarea ref={inputRef} aria-label="Ask Atlas" value={draft} maxLength={2000}
                onChange={(event) => setDraft(event.target.value)} onKeyDown={onKey}
                placeholder="Ask a question about your files…" rows={1} disabled={busy} />
              <motion.button type="submit" aria-label="Send" disabled={busy || !draft.trim()}
                whileTap={reduceMotion ? undefined : { scale: 0.96 }} transition={{ duration: 0.14, ease: EASE }}
                className="workspace-button workspace-primary">
                {busy ? "Opening…" : "Send"}
              </motion.button>
            </div>
            {failed && <p role="alert" className="mt-2 text-sm text-muted">Couldn’t start a chat. Try sending again.</p>}
          </form>
        </AtlasStart>
      </div>
    </div>
  );
}
