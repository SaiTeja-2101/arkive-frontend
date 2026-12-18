"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion, AnimatePresence } from "framer-motion";
import { useTheme } from "next-themes";
import { Moon, Sun, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { useIsMobile } from "@/lib/use-is-mobile";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* Brand                                                                       */
/* -------------------------------------------------------------------------- */
function Wordmark() {
  return (
    <span
      aria-hidden
      className="select-none font-heading text-[20px] leading-none"
      style={{ fontFeatureSettings: '"ss01", "ss02"' }}
    >
      <span className="font-black tracking-[-0.025em] text-heading">ARK</span>
      <span className="font-extralight tracking-[-0.012em] text-heading/55">
        IVE
      </span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Inline icons — hand-tuned, 16px, stroke 1.5, currentColor                   */
/* -------------------------------------------------------------------------- */
type IconProps = { className?: string };

const IconHome = ({ className }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M3.5 10.5 12 4l8.5 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-3.5v-6h-7v6H5a1.5 1.5 0 0 1-1.5-1.5z" />
  </svg>
);

/* Atlas — 4-point compass-star with a quiet center mark.
   Concave-edged so it reads as "intelligence / north star", not a chat icon. */
const IconAtlas = ({ className }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 3 L13.05 10.95 L21 12 L13.05 13.05 L12 21 L10.95 13.05 L3 12 L10.95 10.95 Z" />
    <circle cx="12" cy="12" r="0.85" fill="currentColor" stroke="none" />
  </svg>
);

const IconClock = ({ className }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="8.25" />
    <path d="M12 7.5V12l3 1.8" />
  </svg>
);

const IconCollections = ({ className }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4 9.5h5l1.6-2H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10.5a1 1 0 0 1 1-1z" />
    <path d="M6 9.5V7a1 1 0 0 1 1-1h3.6l1.6 2" opacity={0.6} />
  </svg>
);

const IconShared = ({ className }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="9" cy="9" r="3.25" />
    <path d="M3.75 19.25v-.4A4.6 4.6 0 0 1 8.35 14.25h1.3a4.6 4.6 0 0 1 4.6 4.6v.4" />
    <path d="M16 5.5a3 3 0 0 1 0 6" />
    <path d="M18 19.25v-.4a4.4 4.4 0 0 0-2.7-4.05" />
  </svg>
);

const IconTrash = ({ className }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M4.5 6.5h15" />
    <path d="M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5" />
    <path d="M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5" />
    <path d="M10 10.5v6M14 10.5v6" opacity={0.55} />
  </svg>
);

const IconSettings = ({ className }: IconProps) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <circle cx="12" cy="12" r="2.75" />
    <path d="M19.4 14.4a1.5 1.5 0 0 0 .3 1.6l.05.06a1.85 1.85 0 1 1-2.62 2.62l-.06-.05a1.5 1.5 0 0 0-1.6-.3 1.5 1.5 0 0 0-.9 1.37V20a1.85 1.85 0 1 1-3.7 0v-.07a1.5 1.5 0 0 0-.97-1.37 1.5 1.5 0 0 0-1.6.3l-.06.05a1.85 1.85 0 1 1-2.62-2.62l.05-.06a1.5 1.5 0 0 0 .3-1.6 1.5 1.5 0 0 0-1.37-.93H4a1.85 1.85 0 1 1 0-3.7h.07a1.5 1.5 0 0 0 1.37-.97 1.5 1.5 0 0 0-.3-1.6l-.05-.06a1.85 1.85 0 1 1 2.62-2.62l.06.05a1.5 1.5 0 0 0 1.6.3h.06a1.5 1.5 0 0 0 .9-1.37V4a1.85 1.85 0 1 1 3.7 0v.07a1.5 1.5 0 0 0 .9 1.37 1.5 1.5 0 0 0 1.6-.3l.06-.05a1.85 1.85 0 1 1 2.62 2.62l-.05.06a1.5 1.5 0 0 0-.3 1.6V9.4a1.5 1.5 0 0 0 1.37.9H20a1.85 1.85 0 1 1 0 3.7h-.07a1.5 1.5 0 0 0-1.37.9z" />
  </svg>
);

/* -------------------------------------------------------------------------- */
/* Nav item                                                                    */
/* -------------------------------------------------------------------------- */
type NavItem = {
  id: string;
  label: string;
  icon: (p: IconProps) => ReactNode;
  badge?: string;
  kbd?: string;
};

const PRIMARY_NAV: NavItem[] = [
  { id: "home", label: "Home", icon: IconHome },
  { id: "search", label: "Search", icon: Search },
  { id: "ask", label: "Atlas", icon: IconAtlas, kbd: "J" },
  { id: "recent", label: "Recent", icon: IconClock },
  // Collections badge is filled in from the live count at render time;
  // see `collectionsBadge` prop usage below.
  { id: "collections", label: "Collections", icon: IconCollections },
  { id: "shared", label: "Shared", icon: IconShared },
];

// Trash sits below a divider — separation between "primary surfaces" and
// recovery-only views feels more archival than a flat six-item list.
const SECONDARY_NAV: NavItem[] = [
  { id: "trash", label: "Trash", icon: IconTrash },
];

function NavRow({
  item,
  active,
  collapsed,
  onClick,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      title={collapsed ? item.label : undefined}
      aria-label={item.label}
      className={cn(
        "group relative flex h-[38px] w-full items-center rounded-md outline-none",
        "font-body text-[14.5px] font-medium tracking-[-0.005em]",
        "transition-colors duration-200",
        active
          ? "bg-card text-heading"
          : "text-fg hover:bg-card/70 hover:text-heading",
        "focus-visible:ring-2 focus-visible:ring-accent/40",
        collapsed ? "justify-center px-0" : "gap-3 px-3",
      )}
    >
      {/* Active rail — sage edge mark, never a fill */}
      {active && (
        <motion.span
          layoutId="sidebar-active-rail"
          aria-hidden
          className="absolute left-0 top-1/2 h-[18px] w-[2px] -translate-y-1/2 rounded-full bg-accent"
          transition={{ duration: 0.25, ease: EASE }}
        />
      )}
      <Icon
        className={cn(
          "h-[17px] w-[17px] shrink-0 transition-colors duration-200",
          active ? "text-heading" : "text-muted group-hover:text-fg",
        )}
      />
      {!collapsed && (
        <>
          <span className="flex-1 truncate text-left">{item.label}</span>
          {item.badge && (
            <span
              className={cn(
                "font-mono text-[11.5px] tabular-nums leading-none",
                active ? "text-fg" : "text-muted",
              )}
            >
              {item.badge}
            </span>
          )}
          {item.kbd && (
            <kbd
              className={cn(
                "rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[10.5px] tracking-tight",
                active ? "text-fg" : "text-muted",
              )}
            >
              {item.kbd}
            </kbd>
          )}
        </>
      )}
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* + New button + popover menu                                                 */
/* -------------------------------------------------------------------------- */
function NewButton({
  onPickFiles,
  onPickFolder,
  onCreateCollection,
}: {
  onPickFiles: (files: File[]) => void;
  onPickFolder: (files: File[]) => void;
  onCreateCollection: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  // Click-outside dismiss
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const handlePicked =
    (cb: (files: File[]) => void) => (e: ChangeEvent<HTMLInputElement>) => {
      const list = e.target.files;
      if (list && list.length > 0) cb(Array.from(list));
      e.target.value = "";
    };

  const items = [
    {
      label: "Upload files",
      detail: "PDFs, images, docs",
      onSelect: () => filesInputRef.current?.click(),
      kbd: "U",
      glyph: (
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 16V4M7 9l5-5 5 5" />
          <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" opacity={0.65} />
        </svg>
      ),
    },
    {
      label: "Upload folder",
      detail: "Keep the structure",
      onSelect: () => folderInputRef.current?.click(),
      kbd: "F",
      glyph: (
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9.5h5l1.6-2H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10.5a1 1 0 0 1 1-1z" />
          <path d="M11.5 14.5h5M14 12v5" opacity={0.7} />
        </svg>
      ),
    },
    {
      label: "Create collection",
      detail: "Group files by idea",
      onSelect: onCreateCollection,
      kbd: "C",
      glyph: (
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
          <rect x="4" y="6" width="16" height="13" rx="1.5" />
          <path d="M4 9.5h16M9 13.5h6M12 11v5" opacity={0.7} />
        </svg>
      ),
    },
  ];

  return (
    <div ref={containerRef} className="relative">
      <input
        ref={filesInputRef}
        type="file"
        multiple
        onChange={handlePicked(onPickFiles)}
        className="sr-only"
        aria-hidden
        tabIndex={-1}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        onChange={handlePicked(onPickFolder)}
        className="sr-only"
        aria-hidden
        tabIndex={-1}
        {...({
          webkitdirectory: "",
          directory: "",
          mozdirectory: "",
        } as Record<string, string>)}
      />
      <motion.button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        whileTap={reduceMotion ? undefined : { scale: 0.985 }}
        transition={{ duration: 0.14, ease: EASE }}
        className={cn(
          "group flex h-10 w-full items-center gap-2.5 rounded-lg px-3 outline-none",
          "border border-line bg-surface text-left",
          "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_5%,transparent)_inset,0_1px_2px_rgba(0,0,0,0.08)]",
          "transition-[border-color,background-color] duration-200",
          "hover:border-line-strong hover:bg-card",
          "focus-visible:ring-2 focus-visible:ring-accent/40",
        )}
      >
        <span
          aria-hidden
          className={cn(
            "grid h-[22px] w-[22px] place-items-center rounded-md bg-accent text-accent-on",
            "transition-transform duration-200 group-hover:rotate-90",
          )}
        >
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
        </span>
        <span className="flex-1 font-body text-[14px] font-medium tracking-[-0.005em] text-heading">
          New
        </span>
        <span
          aria-hidden
          className="font-mono text-[11px] tracking-tight text-muted"
        >
          {open ? "esc" : "N"}
        </span>
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -2, scale: 0.99 }}
            transition={{ duration: 0.18, ease: EASE }}
            className={cn(
              "absolute left-0 right-0 top-[calc(100%+8px)] z-50 origin-top overflow-hidden rounded-xl",
              "border border-line bg-surface",
              "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_6%,transparent)_inset,0_18px_40px_-22px_rgba(0,0,0,0.55),0_40px_80px_-30px_rgba(0,0,0,0.6)]",
              "p-1.5",
            )}
            style={{ minWidth: 244 }}
          >
            {items.map((it) => (
              <button
                key={it.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
                className={cn(
                  "group flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left outline-none",
                  "transition-colors duration-150",
                  "hover:bg-card focus-visible:bg-card",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-card text-muted",
                    "transition-colors duration-150 group-hover:border-accent-border group-hover:text-accent",
                  )}
                >
                  {it.glyph}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block truncate font-body text-[14px] font-medium tracking-[-0.005em] text-heading">
                    {it.label}
                  </span>
                  <span className="mt-0.5 block truncate font-body text-[12.5px] text-muted">
                    {it.detail}
                  </span>
                </span>
                <kbd className="hidden shrink-0 rounded border border-line bg-card px-1.5 py-0.5 font-mono text-[10.5px] text-muted sm:inline">
                  {it.kbd}
                </kbd>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Storage gauge                                                               */
/* -------------------------------------------------------------------------- */
function StorageGauge({
  usedBytes,
  quotaBytes,
}: {
  usedBytes: number;
  quotaBytes: number;
}) {
  const reduceMotion = useReducedMotion();
  const pct =
    quotaBytes > 0 ? Math.min(100, (usedBytes / quotaBytes) * 100) : 0;
  const freeBytes = Math.max(0, quotaBytes - usedBytes);

  // Compact "7.4 GB" style — sidebar real-estate is tight.
  const fmt = (b: number) => {
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
    if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
    return `${(b / (1024 * 1024 * 1024)).toFixed(b < 10 * 1024 ** 3 ? 1 : 0)} GB`;
  };
  const quotaLabel = `${(quotaBytes / 1024 ** 3).toFixed(0)} GB`;

  return (
    <div className="px-1.5 pb-1.5 pt-1">
      <div className="flex items-baseline justify-between">
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
          Storage
        </span>
        <span className="font-mono text-[12px] tabular-nums text-fg">
          {fmt(usedBytes)}
          <span className="text-muted"> / {quotaLabel}</span>
        </span>
      </div>

      <div className="relative mt-2.5 h-[4px] w-full overflow-hidden rounded-full bg-card">
        <motion.div
          initial={reduceMotion ? false : { width: 0 }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 1.1, ease: EASE, delay: 0.2 }}
          className="h-full rounded-full bg-accent"
        />
      </div>

      <p className="mt-3 font-body text-[13px] leading-[1.5] text-muted">
        <span className="font-medium text-fg">{fmt(freeBytes)} free</span>
        <span className="text-muted"> · </span>
        <span className="font-serif italic text-accent">
          {pct < 80 ? "plenty of room." : "getting cosy."}
        </span>
      </p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Theme toggle (compact, sidebar variant)                                     */
/* -------------------------------------------------------------------------- */
const subscribeNoop = () => () => {};

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const reduceMotion = useReducedMotion();
  const mounted = useSyncExternalStore(
    subscribeNoop,
    () => true,
    () => false,
  );
  const isDark = mounted ? resolvedTheme === "dark" : true;
  const next = isDark ? "light" : "dark";

  return (
    <button
      type="button"
      aria-label={`Switch to ${next} mode`}
      onClick={() => setTheme(next)}
      className={cn(
        "inline-flex h-7 w-7 items-center justify-center rounded-md outline-none",
        "text-muted transition-colors duration-200",
        "hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40",
      )}
    >
      <AnimatePresence initial={false} mode="wait">
        {mounted ? (
          <motion.span
            key={isDark ? "m" : "s"}
            initial={reduceMotion ? false : { opacity: 0, rotate: -22 }}
            animate={{ opacity: 1, rotate: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, rotate: 22 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="grid place-items-center"
          >
            {isDark ? <Moon size={15} strokeWidth={1.7} /> : <Sun size={15} strokeWidth={1.7} />}
          </motion.span>
        ) : (
          <span className="h-[15px] w-[15px]" aria-hidden />
        )}
      </AnimatePresence>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* User pill                                                                   */
/* -------------------------------------------------------------------------- */
function UserPill({ name, email }: { name: string; email: string }) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [signingOut, setSigningOut] = useState(false);
  const initial = (name || email || "?").trim().charAt(0).toUpperCase();

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <div className="group flex items-center gap-2.5 rounded-lg px-2 py-2 transition-colors duration-200 hover:bg-card">
      <span
        aria-hidden
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-subtle font-heading text-[13px] font-semibold text-accent"
      >
        {initial}
      </span>
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate font-body text-[13.5px] font-medium tracking-[-0.005em] text-heading">
          {name}
        </p>
        <p className="truncate font-mono text-[11.5px] text-muted">{email}</p>
      </div>
      <div className="flex items-center gap-0.5">
        <ThemeToggle />
        <motion.button
          type="button"
          onClick={handleSignOut}
          aria-label="Sign out"
          whileTap={reduceMotion ? undefined : { scale: 0.92 }}
          transition={{ duration: 0.15, ease: EASE }}
          className={cn(
            // Always visible (was hover-only) — sign-out shouldn't be hidden.
            "inline-grid h-7 w-7 place-items-center rounded-md outline-none",
            "text-muted transition-[color,background-color] duration-200",
            "hover:bg-card hover:text-heading",
            "focus-visible:ring-2 focus-visible:ring-accent/40",
          )}
        >
          {signingOut ? (
            <span
              aria-hidden
              className="block h-3 w-3 animate-spin rounded-full border border-line-strong border-t-accent"
            />
          ) : (
            <svg
              viewBox="0 0 24 24"
              width="15"
              height="15"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.6}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 5h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-4" />
              <path d="M10 16l-4-4 4-4M6 12h11" />
            </svg>
          )}
        </motion.button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Sidebar                                                                     */
/* -------------------------------------------------------------------------- */
export const SIDEBAR_WIDTH = 256;
export const SIDEBAR_WIDTH_COLLAPSED = 64;
export const SIDEBAR_WIDTH_MOBILE = 280;

export function Sidebar({
  active,
  onNavigate,
  onOpenPalette,
  onPickFiles,
  onPickFolder,
  onCreateCollection,
  user,
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onMobileClose,
  collectionsBadge,
  recentBadge,
  storage,
}: {
  active: string;
  onNavigate: (id: string) => void;
  onOpenPalette: () => void;
  onPickFiles: (files: File[]) => void;
  onPickFolder: (files: File[]) => void;
  onCreateCollection: () => void;
  user: { name: string; email: string };
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onMobileClose?: () => void;
  /** Override for the Collections nav row's badge (file count across all auto-collections). */
  collectionsBadge?: string;
  /** Count of files that have been opened at least once (Recent destination). */
  recentBadge?: string;
  /** Real storage usage for the gauge. Falls back to an empty bar until loaded. */
  storage?: { usedBytes: number; quotaBytes: number };
}) {
  const reduceMotion = useReducedMotion();
  const isMobile = useIsMobile();
  // On mobile (drawer mode) we never want icon-only content even if the user
  // had the sidebar collapsed on desktop — the drawer is 280px wide and labels
  // should be visible. `effectiveCollapsed` is what every render below uses.
  const effectiveCollapsed = isMobile ? false : collapsed;

  // Wrap nav callback so taps in the mobile drawer auto-dismiss it.
  const handleNavigate = (id: string) => {
    onNavigate(id);
    onMobileClose?.();
  };

  return (
    <>
      {/* Mobile backdrop — visible only when drawer is open on small screens. */}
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
        initial={reduceMotion ? false : { opacity: 0, x: -8 }}
        animate={{
          opacity: 1,
          x: 0,
          width: effectiveCollapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH,
        }}
        transition={{
          opacity: { duration: 0.5, ease: EASE },
          x: { duration: 0.5, ease: EASE },
          width: { duration: 0.32, ease: EASE },
        }}
        className={cn(
          // Desktop: fixed column always visible at z-30.
          // Mobile: same fixed column but slides off-screen when drawer closed
          //         and lifts to z-50 above the backdrop when open.
          "fixed left-0 top-0 flex h-screen flex-col",
          "border-r border-line bg-surface",
          "md:z-30 md:flex",
          mobileOpen ? "max-md:z-50" : "max-md:z-30",
          "max-md:transition-transform max-md:duration-300 max-md:ease-out",
          mobileOpen ? "max-md:translate-x-0" : "max-md:-translate-x-full",
          // Force expanded width on mobile (no icon-only mode in the drawer).
          "max-md:!w-[280px]",
        )}
        style={{ width: effectiveCollapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH }}
      >
      {/* Brand row + collapse toggle */}
      <div
        className={cn(
          "flex h-[60px] items-center",
          effectiveCollapsed ? "justify-center px-0" : "justify-between px-5",
        )}
      >
        {!effectiveCollapsed && (
          <button
            type="button"
            onClick={() => onNavigate("home")}
            aria-label="Arkive — home"
            className="inline-flex items-center rounded-md outline-none transition-opacity duration-200 hover:opacity-80 focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            <Wordmark />
          </button>
        )}
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={effectiveCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={effectiveCollapsed ? "Expand sidebar" : "Collapse sidebar"}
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

      {/* Header cluster: Search + New */}
      <div
        className={cn(
          "flex flex-col gap-2 pb-4",
          effectiveCollapsed ? "items-center px-2" : "px-3",
        )}
      >
        {effectiveCollapsed ? (
          <button
            type="button"
            onClick={onOpenPalette}
            aria-label="Search files"
            title="Search files (⌘K)"
            className={cn(
              "inline-grid h-10 w-10 place-items-center rounded-lg outline-none",
              "border border-line bg-card/60",
              "transition-colors duration-200 hover:border-line-strong hover:bg-card",
              "focus-visible:ring-2 focus-visible:ring-accent/40",
            )}
          >
            <Search size={15} strokeWidth={1.7} className="text-muted" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenPalette}
            className={cn(
              "group flex h-10 w-full items-center gap-2.5 rounded-lg px-3 outline-none",
              "border border-line bg-card/60",
              "transition-colors duration-200 hover:border-line-strong hover:bg-card",
              "focus-visible:ring-2 focus-visible:ring-accent/40",
            )}
          >
            <Search size={15} strokeWidth={1.7} className="text-muted" />
            <span className="flex-1 truncate text-left font-body text-[13.5px] tracking-[-0.003em] text-fg">
              Search files
            </span>
            <span className="inline-flex items-center gap-0.5">
              <kbd className="rounded border border-line bg-surface px-1.5 py-px font-mono text-[10.5px] tracking-tight text-muted">
                ⌘
              </kbd>
              <kbd className="rounded border border-line bg-surface px-1.5 py-px font-mono text-[10.5px] tracking-tight text-muted">
                K
              </kbd>
            </span>
          </button>
        )}

        {effectiveCollapsed ? (
          <button
            type="button"
            onClick={() => onCreateCollection()}
            aria-label="New (open from expanded sidebar)"
            title="Expand to use + New"
            className={cn(
              "inline-grid h-10 w-10 place-items-center rounded-lg outline-none",
              "border border-line bg-surface",
              "transition-colors duration-200 hover:border-line-strong hover:bg-card",
              "focus-visible:ring-2 focus-visible:ring-accent/40",
            )}
          >
            <span
              aria-hidden
              className="grid h-[20px] w-[20px] place-items-center rounded-md bg-accent text-accent-on"
            >
              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
          </button>
        ) : (
          <NewButton
            onPickFiles={onPickFiles}
            onPickFolder={onPickFolder}
            onCreateCollection={onCreateCollection}
          />
        )}
      </div>

      {/* Primary nav — Home → Atlas → Recent → Collections → Shared, then
          a hairline divider, then Trash as the only secondary item. */}
      <nav
        aria-label="Sidebar navigation"
        className={cn(
          "flex-1 overflow-y-auto pb-4",
          effectiveCollapsed ? "px-2" : "px-2",
        )}
      >
        <div className="flex flex-col gap-0.5">
          {PRIMARY_NAV.map((item) => {
            // Override the Collections / Recent badges with live counts when
            // supplied by the shell; fall back to the static badge otherwise.
            let renderItem = item;
            if (item.id === "collections" && collectionsBadge !== undefined) {
              renderItem = { ...item, badge: collectionsBadge };
            } else if (item.id === "recent" && recentBadge !== undefined) {
              renderItem = { ...item, badge: recentBadge };
            }
            return (
              <NavRow
                key={item.id}
                item={renderItem}
                active={active === item.id}
                collapsed={effectiveCollapsed}
                onClick={() => handleNavigate(item.id)}
              />
            );
          })}
        </div>
        <div aria-hidden className="my-3 mx-3 h-px bg-line/60" />
        <div className="flex flex-col gap-0.5">
          {SECONDARY_NAV.map((item) => (
            <NavRow
              key={item.id}
              item={item}
              active={active === item.id}
              collapsed={effectiveCollapsed}
              onClick={() => handleNavigate(item.id)}
            />
          ))}
        </div>
      </nav>

      {/* Footer — storage gauge → settings → user pill */}
      <div
        className={cn(
          "flex flex-col gap-1 border-t border-line/70 py-3",
          effectiveCollapsed ? "px-2" : "px-3",
        )}
      >
        {!effectiveCollapsed && (
          <StorageGauge
            usedBytes={storage?.usedBytes ?? 0}
            quotaBytes={storage?.quotaBytes ?? 5 * 1024 ** 3}
          />
        )}

        <div className="mt-1">
          <NavRow
            item={{ id: "settings", label: "Settings", icon: IconSettings }}
            active={active === "settings"}
            collapsed={effectiveCollapsed}
            onClick={() => handleNavigate("settings")}
          />
        </div>

        {!effectiveCollapsed && (
          <div className="mt-1 -mx-1">
            <UserPill name={user.name} email={user.email} />
          </div>
        )}
        {effectiveCollapsed && (
          <div className="mt-1 grid place-items-center">
            <span
              aria-hidden
              className="grid h-8 w-8 place-items-center rounded-full bg-accent-subtle font-heading text-[13px] font-semibold text-accent"
              title={user.name}
            >
              {(user.name || user.email || "?").trim().charAt(0).toUpperCase()}
            </span>
          </div>
        )}
      </div>
    </motion.aside>
    </>
  );
}

export default Sidebar;
