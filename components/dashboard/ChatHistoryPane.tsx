"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Ellipsis, History, MessageSquare, PanelLeftClose, PanelLeftOpen, Pencil, Search, SquarePen, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api";
import { useIsMobile } from "@/lib/use-is-mobile";
import {
  BUCKET_LABELS,
  groupByDate,
  type DateBucket,
  type GroupedChats,
} from "@/lib/chat-date";
import {
  subscribeChatListRefresh,
  triggerChatListRefresh,
} from "./chat-history-bus";
import type { ChatSummary } from "./AskShell";

const EASE = [0.25, 0.1, 0.25, 1] as const;
const BUCKET_ORDER: DateBucket[] = [
  "today",
  "yesterday",
  "last7",
  "last30",
  "older",
];

/* -------------------------------------------------------------------------- */
/* History pane — middle column                                                */
/* -------------------------------------------------------------------------- */

export const HISTORY_WIDTH = 260;
export const HISTORY_WIDTH_COLLAPSED = 56;

function relativeTime(iso: string, now = new Date()): string {
  const then = new Date(iso);
  const diff = now.getTime() - then.getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "now";
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d`;
  const wk = Math.floor(day / 7);
  if (wk < 5) return `${wk}w`;
  const mo = Math.floor(day / 30);
  if (mo < 12) return `${mo}mo`;
  return `${Math.floor(day / 365)}y`;
}

export function ChatHistoryPane({
  initialChats,
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onMobileClose,
}: {
  initialChats: ChatSummary[];
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
}) {
  const router = useRouter();
  const params = useParams<{ chatId?: string }>();
  const activeId = params?.chatId ?? null;
  const reduceMotion = useReducedMotion();
  const isMobile = useIsMobile(1024);
  // Mobile drawer always shows full content even if desktop state was collapsed.
  const effectiveCollapsed = isMobile ? false : collapsed;

  const drawerRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const drawerOpen = isMobile && mobileOpen;

  useLayoutEffect(() => {
    if (!drawerOpen) return;
    const trigger = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Move focus after the drawer has been made interactive.
    const frame = requestAnimationFrame(() => {
      if (!drawerRef.current?.contains(document.activeElement)) closeRef.current?.focus({ preventScroll: true });
    });
    // Keep Escape available if a control lost focus while the drawer changed.
    function closeOnEscape(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented) closeRef.current?.click();
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = overflow;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [drawerOpen]);

  const [chats, setChats] = useState<ChatSummary[]>(initialChats);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  // Subscribe to refresh signals from ChatThread (stream `done`, etc.)
  useSyncExternalStore(
    subscribeChatListRefresh,
    () => 0,
    () => 0,
  );

  // Wrap chat-row clicks so taps in the mobile drawer auto-dismiss it.
  const handleSelect = useCallback(
    (id: string) => {
      router.push(`/dashboard/ask/${id}`);
      onMobileClose?.();
    },
    [router, onMobileClose],
  );

  const refetch = useCallback(async () => {
    try {
      const body = await apiFetch<{ chats: ChatSummary[] }>("/api/chats");
      setChats(body.chats ?? []);
    } catch {
      // best-effort; leave list as-is on failure
    }
  }, []);

  useEffect(() => {
    return subscribeChatListRefresh(() => {
      void refetch();
    });
  }, [refetch]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return chats;
    return chats.filter((c) => c.title.toLowerCase().includes(q) || c.preview?.toLowerCase().includes(q));
  }, [chats, query]);

  const grouped: GroupedChats<ChatSummary> = useMemo(
    () => groupByDate(filtered),
    [filtered],
  );

  const onNewChat = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    setFailure("");
    try {
      const { id } = await apiFetch<{ id: string }>("/api/chats", {
        method: "POST",
        body: JSON.stringify({}),
      });
      setQuery("");
      // Optimistic insert so the row exists immediately.
      const now = new Date().toISOString();
      setChats((prev) => [
        {
          id,
          title: "New chat",
          createdAt: now,
          lastMessageAt: now,
          messageCount: 0,
        },
        ...prev,
      ]);
      router.push(`/dashboard/ask/${id}`);
      onMobileClose?.();
    } catch (err) {
      setFailure("Couldn’t start a chat. Please try again.");
      console.error("[history] new chat failed", err);
    } finally {
      setBusy(false);
    }
  }, [busy, router, onMobileClose]);

  const onDelete = useCallback(
    async (id: string) => {
      setFailure("");
      // Optimistic remove.
      setChats((prev) => prev.filter((c) => c.id !== id));
      try {
        await apiFetch(`/api/chats/${id}`, { method: "DELETE" });
        if (activeId === id) router.push("/dashboard/ask");
      } catch (err) {
        setFailure("Couldn’t delete the chat. Please try again.");
        console.error("[history] delete failed", err);
        void refetch();
      }
    },
    [activeId, refetch, router],
  );

  const onRename = useCallback(
    async (id: string, title: string) => {
      const trimmed = title.trim().slice(0, 120);
      if (!trimmed) return;
      setFailure("");
      setChats((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title: trimmed } : c)),
      );
      try {
        await apiFetch(`/api/chats/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ title: trimmed }),
        });
        triggerChatListRefresh();
        if (activeId === id) router.refresh();
      } catch (err) {
        setFailure("Couldn’t rename the chat. Please try again.");
        console.error("[history] rename failed", err);
        void refetch();
      }
    },
    [refetch, activeId, router],
  );

  const hasResults = filtered.length > 0;

  return (
    <>
      {/* Backdrop for the chat drawer below lg. */}
      <div
        onClick={onMobileClose}
        aria-hidden
        className={cn(
          "lg:hidden fixed inset-0 z-40 bg-black/50",
          "transition-opacity duration-150 ease-out",
          mobileOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none",
        )}
      />

      <motion.aside
        ref={drawerRef}
        role={drawerOpen ? "dialog" : undefined}
        aria-modal={drawerOpen || undefined}
        aria-label="Chat history"
        inert={isMobile && !mobileOpen}
        onKeyDown={(event) => {
          if (!drawerOpen || event.defaultPrevented) return;
          if (event.key !== "Tab") return;
          const controls = Array.from(drawerRef.current?.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled)") ?? [])
            .filter((control) => control.tabIndex >= 0 && control.getClientRects().length > 0);
          const edge = event.shiftKey ? controls.at(0) : controls.at(-1);
          if (document.activeElement === edge) {
            event.preventDefault();
            (event.shiftKey ? controls.at(-1) : controls.at(0))?.focus();
          }
        }}
        initial={false}
        animate={{
          width: effectiveCollapsed ? HISTORY_WIDTH_COLLAPSED : HISTORY_WIDTH,
        }}
        transition={{ duration: 0.15, ease: EASE }}
        style={{
          width: effectiveCollapsed ? HISTORY_WIDTH_COLLAPSED : HISTORY_WIDTH,
        }}
        className={cn(
          "atlas-history flex shrink-0 flex-col border-r border-line bg-surface",
          // Desktop: sticky column inside the AskShell flex layout.
          "lg:sticky lg:top-0 lg:h-dvh",
          // Mobile: fixed overlay drawer at z-50, slides in via translate.
          "max-lg:fixed max-lg:left-0 max-lg:top-0 max-lg:z-50 max-lg:h-dvh",
          "max-lg:!w-[300px]",
          "max-lg:transition-transform max-lg:duration-150 max-lg:ease-out",
          mobileOpen ? "max-lg:translate-x-0" : "max-lg:-translate-x-full",
          // Before hydration only CSS knows the viewport. After that inert
          // handles keyboard and pointer access without delaying focus.
          !isMobile && "max-lg:invisible",
        )}
      >
      <div className={cn("flex shrink-0 flex-col gap-2 border-b border-line pb-3", effectiveCollapsed ? "items-center px-2" : "px-3")}>
        <div className="flex h-14 items-center justify-between">
          {!effectiveCollapsed && <h2 className="flex items-center gap-2 pl-1 text-sm font-semibold"><History size={16} className="text-muted" />Chats</h2>}
          {drawerOpen && <button ref={closeRef} type="button" onClick={onMobileClose}
            aria-label="Close chats" className="workspace-button workspace-icon"><X size={18} /></button>}
          {onToggleCollapse && !isMobile && (
            <button type="button" onClick={onToggleCollapse}
              aria-label={effectiveCollapsed ? "Expand chats" : "Collapse chats"}
              title={effectiveCollapsed ? "Expand chats" : "Collapse chats"}
              className="workspace-button workspace-icon">
              {effectiveCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
          )}
        </div>
        <button type="button" onClick={onNewChat} disabled={busy} aria-label="New chat" title="New chat"
          className={cn("workspace-button workspace-primary", effectiveCollapsed && "atlas-new-compact")}>
          <SquarePen size={16} aria-hidden="true" />
          {!effectiveCollapsed && (busy ? "Opening…" : "New chat")}
        </button>
        {failure && <p role="alert" className="workspace-meta wrap-anywhere">{failure}</p>}
        {!effectiveCollapsed && (
          <div
            className="workspace-input-shell atlas-history-search"
          >
            <Search size={14} strokeWidth={1.7} className="text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search chats"
              aria-label="Find a chat"
              className={cn(
                "flex-1 bg-transparent outline-none",
                "font-body text-[13px] tracking-[-0.003em] text-heading",
                "placeholder:text-muted",
              )}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear"
                className="text-muted hover:text-heading"
              >
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            )}
          </div>
        )}
      </div>

      {/* List */}
      <div
        className={cn(
          "flex-1 overflow-y-auto pb-4",
          effectiveCollapsed ? "px-2" : "px-2",
        )}
      >
        {!hasResults && !effectiveCollapsed && (
          <div className="px-3 pt-6 font-body text-[13px] leading-[1.6] text-muted">
            {query
              ? "No chats match that search."
              : "Your conversations will appear here once you start asking."}
          </div>
        )}

        {effectiveCollapsed ? (
          // Keep the rail usable by touch and keyboard.
          <ul className="mt-3 flex flex-col items-center gap-1">
            {filtered.slice(0, 12).map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(c.id)}
                  title={c.title}
                  aria-label={c.title}
                  className={cn("workspace-button workspace-icon", c.id === activeId && "workspace-toggle-selected")}
                ><MessageSquare size={15} aria-hidden="true" /></button>
              </li>
            ))}
          </ul>
        ) : (
          BUCKET_ORDER.map((bucket) => {
            const rows = grouped[bucket];
            if (rows.length === 0) return null;
            return (
              <div key={bucket} className="mt-4 first:mt-3">
                <p className="workspace-meta px-2 pb-1.5 pt-1 font-medium">
                  {BUCKET_LABELS[bucket]}
                </p>
                <ul className="flex flex-col gap-0.5">
                  <AnimatePresence initial={false}>
                    {rows.map((c) => (
                      <motion.li
                        key={c.id}
                        initial={reduceMotion ? false : { opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduceMotion ? undefined : { opacity: 0 }}
                        transition={{ duration: 0.18, ease: EASE }}
                      >
                        <ChatRow
                          chat={c}
                          active={c.id === activeId}
                          onSelect={() => handleSelect(c.id)}
                          onRename={(title) => onRename(c.id, title)}
                          onDelete={() => onDelete(c.id)}
                        />
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </div>
            );
          })
        )}
      </div>
    </motion.aside>
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Row                                                                          */
/* -------------------------------------------------------------------------- */

function ChatRow({
  chat,
  active,
  onSelect,
  onRename,
  onDelete,
}: {
  chat: ChatSummary;
  active: boolean;
  onSelect: () => void;
  onRename: (title: string) => void | Promise<void>;
  onDelete: () => void | Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(chat.title);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [actions, setActions] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!actions && !confirmingDelete) return;
    function closeOutside(event: Event) {
      if (row.current?.contains(event.target as Node)) return;
      setActions(false);
      setConfirmingDelete(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("focusin", closeOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("focusin", closeOutside);
    };
  }, [actions, confirmingDelete]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      const t = window.setTimeout(() => inputRef.current?.select(), 30);
      return () => window.clearTimeout(t);
    }
  }, [editing]);

  const commitRename = useCallback(
    (e?: FormEvent) => {
      e?.preventDefault();
      if (draft.trim() && draft.trim() !== chat.title) onRename(draft);
      setEditing(false);
    },
    [draft, chat.title, onRename],
  );

  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setEditing(false);
      setDraft(chat.title);
    }
  };

  const time = relativeTime(chat.lastMessageAt);
  const preview = chat.preview?.trim();
  const showPreview = preview && preview.toLowerCase() !== chat.title.trim().toLowerCase();
  function dismiss() {
    setActions(false);
    setConfirmingDelete(false);
    trigger.current?.focus();
  }
  return (
    <div ref={row} onKeyDown={(event) => {
      if (event.key === "Escape" && (actions || confirmingDelete)) {
        event.preventDefault();
        dismiss();
      }
    }} className={cn("rounded-lg px-2 py-1.5 transition-colors duration-150", active ? "bg-card" : "hover:bg-card/60")}>
      {editing ? (
        <form onSubmit={commitRename}>
          <input aria-label="Rename chat" ref={inputRef} value={draft} maxLength={120}
            onChange={(e) => setDraft(e.target.value)} onBlur={() => commitRename()} onKeyDown={onKey}
            className="workspace-text-input w-full text-[13px]" />
        </form>
      ) : (
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => { setActions(false); setConfirmingDelete(false); onSelect(); }}
            aria-current={active ? "page" : undefined} title={chat.title}
            className="flex min-h-11 min-w-0 flex-1 flex-col justify-center gap-1 text-left">
            <span className="flex w-full items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{chat.title}</span>
              <span className="workspace-meta shrink-0 tabular-nums">{time}</span>
            </span>
            <span className="workspace-meta block w-full truncate">{showPreview ? preview : chat.messageCount === 0 ? "No messages yet" :
              chat.messageCount + (chat.messageCount === 1 ? " message" : " messages")}</span>
          </button>
          <button type="button" ref={trigger} aria-label={"Chat options for " + chat.title}
            aria-expanded={actions || confirmingDelete} onClick={() => actions || confirmingDelete ? dismiss() : setActions(true)}
            className="workspace-button workspace-icon"><Ellipsis size={16} /></button>
        </div>
      )}
      {actions && (
        <div className="mt-1 flex items-center gap-1 border-t border-line pt-1">
          <button type="button" className="workspace-button workspace-quiet" onClick={() => {
            setDraft(chat.title); setEditing(true); setActions(false);
          }}><Pencil size={14} />Rename</button>
          <button type="button" className="workspace-button workspace-quiet workspace-danger"
            onClick={() => { setActions(false); setConfirmingDelete(true); }}><Trash2 size={14} />Delete</button>
        </div>
      )}
      {confirmingDelete && (
        <div className="pb-1">
          <p className="mb-2 mt-1 text-[13px]">Delete this chat permanently?</p>
          <div className="flex gap-2">
            <button type="button" onClick={dismiss} className="workspace-button">Cancel</button>
            <button type="button" onClick={() => { setConfirmingDelete(false); void onDelete(); }}
              className="workspace-button workspace-danger">Delete</button>
          </div>
        </div>
      )}
    </div>
  );
}
