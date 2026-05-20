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
import { cn } from "@/lib/utils";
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
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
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
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void startChat(draft);
    }
  };

  return (
    <div className="relative flex h-screen flex-col overflow-hidden">
      {/* Ambient sage atmosphere — large soft radial behind the hero */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-0"
        style={{
          backgroundImage:
            "radial-gradient(55% 50% at 50% 38%, color-mix(in oklab, var(--accent) 10%, transparent), transparent 70%)",
        }}
      />

      {/* Title strip — kept for visual parity with ChatThread */}
      <div className="relative z-10 sticky top-0 flex h-[56px] items-center gap-2 border-b border-line/70 bg-bg/85 px-4 sm:px-7 backdrop-blur-xl">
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
        <SparkGlyphSmall className="h-3 w-3 text-accent" />
        <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
          Atlas
        </span>
      </div>

      <div className="relative z-10 flex flex-1 flex-col">
        <div className="mx-auto flex w-full max-w-[760px] flex-1 flex-col items-center justify-center px-8 text-center">
          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE }}
            className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted"
          >
            Atlas
          </motion.p>
          <motion.h2
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE, delay: 0.05 }}
            className={cn(
              "mt-3 max-w-[560px] font-heading font-semibold leading-[1.1] tracking-[-0.025em] text-heading",
              "text-[32px] md:text-[40px]",
            )}
          >
            Ask anything about your{" "}
            <span className="font-serif font-normal italic text-accent">
              files.
            </span>
          </motion.h2>
          <motion.p
            initial={reduceMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE, delay: 0.12 }}
            className="mt-4 max-w-[460px] font-body text-[15px] leading-[1.65] text-fg"
          >
            Ask in plain language. Atlas reads across your files and answers
            with sources you can jump to.
          </motion.p>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, ease: EASE, delay: 0.2 }}
            className="mt-9 w-full max-w-[560px]"
          >
            <form onSubmit={onSubmit}>
              <div className="flex items-end gap-2 rounded-2xl border border-line bg-surface px-4 py-3 focus-within:border-line-strong shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_5%,transparent)_inset,0_18px_36px_-22px_rgba(0,0,0,0.34)]">
                <textarea
                  ref={inputRef}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={onKey}
                  placeholder="Ask anything about your files…"
                  rows={1}
                  disabled={busy}
                  style={{ overflowY: "hidden" }}
                  className={cn(
                    "flex-1 resize-none bg-transparent outline-none",
                    "font-body text-[15px] leading-[1.5] tracking-[-0.005em] text-heading",
                    "placeholder:text-muted",
                  )}
                />
                <motion.button
                  type="submit"
                  disabled={busy || !draft.trim()}
                  whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                  transition={{ duration: 0.14, ease: EASE }}
                  aria-label="Send"
                  className={cn(
                    "inline-grid h-9 w-9 place-items-center rounded-lg outline-none",
                    "bg-accent text-accent-on transition-colors duration-200",
                    "hover:bg-accent-hover",
                    "disabled:cursor-not-allowed disabled:bg-card disabled:text-muted",
                    "focus-visible:ring-2 focus-visible:ring-accent/50",
                  )}
                >
                  {busy ? (
                    <span
                      aria-hidden
                      className="block h-3 w-3 animate-spin rounded-full border border-current border-t-transparent"
                    />
                  ) : (
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  )}
                </motion.button>
              </div>
              <p className="mt-2 text-left font-mono text-[10.5px] tracking-tight text-muted">
                Enter to send · Shift+Enter for newline
              </p>
            </form>

            <div className="mt-7 flex flex-col gap-1">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void startChat(s)}
                  disabled={busy}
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
          </motion.div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Small Atlas spark glyph for the title strip                                */
/* -------------------------------------------------------------------------- */
function SparkGlyphSmall({ className }: { className?: string }) {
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
