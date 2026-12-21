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
import { AtlasComposer } from "./AtlasComposer";
import type { AtlasSuggestion } from "@/lib/prompt-suggestions";
import { AtlasLabel, AtlasNavigation, AtlasStart } from "./AtlasStart";
import { apiFetch } from "@/lib/api";
import { triggerChatListRefresh } from "./chat-history-bus";


/* -------------------------------------------------------------------------- */
/* EmptyAsk — shown at /dashboard/ask when the user has no chats yet.          */
/*                                                                             */
/* Submitting:                                                                 */
/*   1. POST /api/chats → returns { id }                                       */
/*   2. router.push(`/dashboard/ask/${id}?q=${encodeURIComponent(question)}`)  */
/*   3. ChatThread on that route auto-fires the message from ?q on mount       */
/* -------------------------------------------------------------------------- */

export function EmptyAsk({
  suggestions,
}: {
  suggestions?: AtlasSuggestion[];
}) {
  const router = useRouter();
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
      <header className="atlas-topbar"><AtlasNavigation /><AtlasLabel /></header>
      <div className="atlas-scroll min-h-0 flex-1 overflow-y-auto">
        <AtlasStart welcome suggestions={suggestions} busy={busy} onPick={(question) => void startChat(question)}>
          <AtlasComposer inputRef={inputRef} draft={draft} onChange={setDraft} onKeyDown={onKey}
            onSubmit={onSubmit} busy={busy} />
          {failed && <p role="alert" className="mt-2 text-sm text-muted">Couldn’t start a chat. Try sending again.</p>}
        </AtlasStart>
      </div>
    </div>
  );
}
