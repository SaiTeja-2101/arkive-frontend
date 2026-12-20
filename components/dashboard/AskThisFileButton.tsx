"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, MessageCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { cn } from "@/lib/utils";
import { triggerChatListRefresh } from "./chat-history-bus";

export function AskThisFileButton({ fileId, compact = false }: { fileId: string; compact?: boolean }) {
  const router = useRouter();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function openChat() {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(false);
    try {
      const { id, sourceFileId } = await apiFetch<{ id: string; sourceFileId: string | null }>("/api/chats", {
        method: "POST",
        body: JSON.stringify({ fileId }),
      });
      if (sourceFileId !== fileId) throw new Error("The server did not set the file scope.");
      triggerChatListRefresh();
      router.push(`/dashboard/ask/${encodeURIComponent(id)}`);
    } catch {
      pending.current = false;
      setBusy(false);
      setError(true);
    }
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        title="Ask this file"
        aria-label="Ask this file"
        aria-busy={busy}
        disabled={busy}
        onClick={openChat}
        className={cn(
          "inline-flex items-center gap-2 rounded-lg border border-accent-border bg-accent-subtle px-2.5 text-xs font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-on focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60",
          compact ? "h-8 sm:px-3" : "min-h-9 px-3",
        )}
      >
        {busy ? <LoaderCircle size={15} className="animate-spin" aria-hidden /> : <MessageCircle size={15} aria-hidden />}
        <span className={cn(compact && "hidden sm:inline")}>{busy ? "Opening…" : "Ask this file"}</span>
      </button>
      {error && (
        <p role="alert" className="absolute right-0 top-full z-30 mt-2 w-52 rounded-lg border border-line bg-surface px-3 py-2 text-xs text-heading shadow-lg">
          Couldn’t open Atlas. Try again.
        </p>
      )}
    </div>
  );
}
