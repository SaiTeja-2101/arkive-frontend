"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Search } from "lucide-react";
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

export const HISTORY_WIDTH = 300;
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
  const isMobile = useIsMobile();
  // Mobile drawer always shows full content even if desktop state was collapsed.
  const effectiveCollapsed = isMobile ? false : collapsed;

  const [chats, setChats] = useState<ChatSummary[]>(initialChats);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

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
    return chats.filter((c) => c.title.toLowerCase().includes(q));
  }, [chats, query]);

  const grouped: GroupedChats<ChatSummary> = useMemo(
    () => groupByDate(filtered),
    [filtered],
  );

  const onNewChat = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const { id } = await apiFetch<{ id: string }>("/api/chats", {
        method: "POST",
        body: JSON.stringify({}),
      });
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
      console.error("[history] new chat failed", err);
    } finally {
      setBusy(false);
    }
  }, [busy, router, onMobileClose]);

  const onDelete = useCallback(
    async (id: string) => {
      // Optimistic remove.
      setChats((prev) => prev.filter((c) => c.id !== id));
      try {
        await apiFetch(`/api/chats/${id}`, { method: "DELETE" });
        if (activeId === id) router.push("/dashboard/ask");
      } catch (err) {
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
      setChats((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title: trimmed } : c)),
      );
      try {
        await apiFetch(`/api/chats/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ title: trimmed }),
        });
        triggerChatListRefresh();
      } catch (err) {
        console.error("[history] rename failed", err);
        void refetch();
      }
    },
    [refetch],
  );

  const hasResults = filtered.length > 0;

  return (
    <>
      {/* Mobile backdrop — only when drawer is open below md. */}
      <div
        onClick={onMobileClose}
        aria-hidden
        className={cn(
          "md:hidden fixed inset-0 z-40 bg-bg/60 backdrop-blur-sm",
          "transition-opacity duration-250 ease-out",
          mobileOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none",
        )}
      />

      <motion.aside
        aria-label="Chat history"
        initial={false}
        animate={{
          width: effectiveCollapsed ? HISTORY_WIDTH_COLLAPSED : HISTORY_WIDTH,
        }}
        transition={{ duration: 0.3, ease: EASE }}
        style={{
          width: effectiveCollapsed ? HISTORY_WIDTH_COLLAPSED : HISTORY_WIDTH,
        }}
        className={cn(
          "flex shrink-0 flex-col border-r border-line/70 bg-surface/40",
          // Desktop: sticky column inside the AskShell flex layout.
          "md:sticky md:top-0 md:h-screen",
          // Mobile: fixed overlay drawer at z-50, slides in via translate.
          "max-md:fixed max-md:left-0 max-md:top-0 max-md:z-50 max-md:h-screen",
          "max-md:!w-[300px]",
          "max-md:transition-transform max-md:duration-300 max-md:ease-out",
          mobileOpen ? "max-md:translate-x-0" : "max-md:-translate-x-full",
        )}
      >
      {/* Header */}
      <div
        className={cn(
          "flex flex-col gap-2 pb-3 pt-5",
          effectiveCollapsed ? "items-center px-2" : "px-4",
        )}
      >
        <div
          className={cn(
            "flex items-center",
            effectiveCollapsed ? "justify-center" : "justify-between",
          )}
        >
          {!effectiveCollapsed && (
            <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
              Chats
            </p>
          )}
          {onToggleCollapse && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={effectiveCollapsed ? "Expand chats" : "Collapse chats"}
              title={effectiveCollapsed ? "Expand chats" : "Collapse chats"}
              className={cn(
                "inline-grid h-7 w-7 place-items-center rounded-md outline-none",
                "text-muted transition-colors duration-150",
                "hover:bg-card hover:text-heading",
                "focus-visible:ring-2 focus-visible:ring-accent/40",
              )}
            >
              <motion.svg
                viewBox="0 0 24 24"
                width="14"
                height="14"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.7}
                strokeLinecap="round"
                strokeLinejoin="round"
                animate={{ rotate: effectiveCollapsed ? 180 : 0 }}
                transition={{ duration: 0.22, ease: EASE }}
              >
                <path d="M14 6l-6 6 6 6" />
              </motion.svg>
            </button>
          )}
        </div>

        {effectiveCollapsed ? (
          <button
            type="button"
            onClick={onNewChat}
            disabled={busy}
            aria-label="New chat"
            title="New chat (N)"
            className={cn(
              "group inline-grid h-10 w-10 place-items-center rounded-lg outline-none",
              "border border-line bg-surface",
              "transition-colors duration-200 hover:border-line-strong hover:bg-card",
              "focus-visible:ring-2 focus-visible:ring-accent/40",
              busy && "opacity-60",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "grid h-[20px] w-[20px] place-items-center rounded-md bg-accent text-accent-on",
                "transition-transform duration-200 group-hover:rotate-90",
              )}
            >
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onNewChat}
            disabled={busy}
            className={cn(
              "group inline-flex h-9 w-full items-center gap-2 rounded-lg px-3 outline-none",
              "border border-line bg-surface text-left",
              "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_5%,transparent)_inset,0_1px_2px_rgba(0,0,0,0.06)]",
              "transition-[border-color,background-color] duration-200",
              "hover:border-line-strong hover:bg-card",
              "focus-visible:ring-2 focus-visible:ring-accent/40",
              busy && "opacity-60",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "grid h-[20px] w-[20px] place-items-center rounded-md bg-accent text-accent-on",
                "transition-transform duration-200 group-hover:rotate-90",
              )}
            >
              <svg
                viewBox="0 0 24 24"
                width="12"
                height="12"
                fill="none"
                stroke="currentColor"
                strokeWidth={2.2}
                strokeLinecap="round"
              >
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
            <span className="flex-1 font-body text-[13.5px] font-medium tracking-[-0.005em] text-heading">
              New chat
            </span>
            <span className="font-mono text-[11px] tracking-tight text-muted">
              N
            </span>
          </button>
        )}

        {/* Search — hidden in effectiveCollapsed mode */}
        {!effectiveCollapsed && (
          <div
            className={cn(
              "flex h-9 items-center gap-2 rounded-lg px-3",
              "border border-line bg-card/40",
              "focus-within:border-line-strong",
            )}
          >
            <Search size={14} strokeWidth={1.7} className="text-muted" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find a chat…"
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
          // Compact: show recent chats as small dots/dashes (top 12 only)
          <ul className="mt-3 flex flex-col items-center gap-1">
            {filtered.slice(0, 12).map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => handleSelect(c.id)}
                  title={c.title}
                  aria-label={c.title}
                  className={cn(
                    "block h-1.5 w-6 rounded-full outline-none transition-colors duration-150",
                    c.id === activeId
                      ? "bg-accent"
                      : "bg-line hover:bg-line-strong",
                    "focus-visible:ring-2 focus-visible:ring-accent/40",
                  )}
                />
              </li>
            ))}
          </ul>
        ) : (
          BUCKET_ORDER.map((bucket) => {
            const rows = grouped[bucket];
            if (rows.length === 0) return null;
            return (
              <div key={bucket} className="mt-4 first:mt-1">
                <p className="px-3 pb-1.5 pt-1 font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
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
  const reduceMotion = useReducedMotion();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(chat.title);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      setDraft(chat.title);
      const t = window.setTimeout(() => inputRef.current?.select(), 30);
      return () => window.clearTimeout(t);
    }
  }, [editing, chat.title]);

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
  const previewText = chat.preview?.trim() ?? "";
  const showPreview =
    !editing && previewText.length > 0 && previewText !== chat.title;

  return (
    <div
      className={cn(
        "group relative flex items-start gap-1.5 rounded-md px-2 py-2",
        "transition-[background-color,box-shadow,transform] duration-200",
        active
          ? "bg-card text-heading shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_6%,transparent)_inset,0_2px_6px_-2px_rgba(0,0,0,0.18)]"
          : "hover:bg-card/60 hover:shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_4%,transparent)_inset]",
      )}
    >
      {active && (
        <motion.span
          layoutId="history-active-rail"
          aria-hidden
          className="absolute left-0 top-3 h-[18px] w-[2px] rounded-full bg-accent"
          transition={{ duration: 0.22, ease: EASE }}
        />
      )}

      {editing ? (
        <form onSubmit={commitRename} className="flex-1">
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => commitRename()}
            onKeyDown={onKey}
            className={cn(
              "block w-full rounded bg-bg/60 px-1.5 py-0.5 outline-none",
              "font-body text-[13.5px] tracking-[-0.005em] text-heading",
              "ring-1 ring-accent/40",
            )}
          />
        </form>
      ) : (
        <button
          type="button"
          onClick={onSelect}
          className={cn(
            "flex min-w-0 flex-1 flex-col items-start gap-0.5 rounded text-left outline-none",
            "focus-visible:ring-2 focus-visible:ring-accent/40",
          )}
        >
          <span className="flex w-full items-baseline gap-2">
            <span
              className={cn(
                "min-w-0 flex-1 truncate font-body text-[13.5px] tracking-[-0.005em]",
                active ? "text-heading" : "text-fg group-hover:text-heading",
              )}
            >
              {chat.title}
            </span>
            <span
              className={cn(
                "shrink-0 font-mono text-[10.5px] tabular-nums leading-none",
                active ? "text-fg/70" : "text-muted",
              )}
            >
              {time}
            </span>
          </span>
          {showPreview && (
            <span
              className={cn(
                "w-full truncate font-body text-[12px] leading-[1.4]",
                active ? "text-fg/65" : "text-muted/85",
              )}
            >
              {previewText}
            </span>
          )}
        </button>
      )}

      {/* Hover actions */}
      {!editing && !confirmingDelete && (
        <div
          className={cn(
            "flex items-center gap-0.5",
            "opacity-0 transition-opacity duration-150",
            "group-hover:opacity-100 focus-within:opacity-100",
            active && "opacity-100",
          )}
        >
          <RowIconButton
            ariaLabel="Rename"
            onClick={() => setEditing(true)}
            icon={
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 20h4l10-10-4-4L4 16v4z" />
                <path d="M14 6l4 4" />
              </svg>
            }
          />
          <RowIconButton
            ariaLabel="Delete"
            onClick={() => setConfirmingDelete(true)}
            icon={
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 7h14" />
                <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" />
                <path d="M6.5 7l.9 12a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12" />
              </svg>
            }
          />
        </div>
      )}

      {confirmingDelete && (
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.14, ease: EASE }}
          className="flex items-center gap-1"
        >
          <button
            type="button"
            onClick={() => {
              setConfirmingDelete(false);
              void onDelete();
            }}
            className={cn(
              "inline-flex h-6 items-center rounded px-2 outline-none",
              "bg-accent font-body text-[11.5px] font-medium text-accent-on",
              "transition-colors duration-150 hover:bg-accent-hover",
            )}
          >
            Delete
          </button>
          <button
            type="button"
            onClick={() => setConfirmingDelete(false)}
            className={cn(
              "inline-flex h-6 items-center rounded px-2 outline-none",
              "border border-line bg-card font-body text-[11.5px] text-fg",
              "hover:bg-card/70",
            )}
          >
            Cancel
          </button>
        </motion.div>
      )}
    </div>
  );
}

function RowIconButton({
  ariaLabel,
  onClick,
  icon,
}: {
  ariaLabel: string;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={cn(
        "inline-grid h-6 w-6 place-items-center rounded outline-none",
        "text-muted transition-colors duration-150",
        "hover:bg-bg/60 hover:text-heading",
        "focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:opacity-100",
      )}
    >
      {icon}
    </button>
  );
}
