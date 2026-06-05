"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiFetch, type BackendCollectionSummary } from "@/lib/api";
import { useLocalStorageState } from "@/lib/use-local-storage-state";
import {
  formatBytes,
  kindForName,
  type FileKind,
} from "./data";

/* -------------------------------------------------------------------------- */
/* Backend search result shape — matches arkive-backend/src/routes/search.ts   */
/* -------------------------------------------------------------------------- */
type BackendSearchResult = {
  id: string;
  name: string;
  mime: string;
  size: number;
  status: string;
  createdAt: string;
  rank: number;
  /**
   * ts_headline output with `[[h]]…[[/h]]` markers around matched terms. Parsed
   * client-side so we never render server-controlled HTML.
   */
  snippet: string;
};

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* Result model — a single keyboard-selectable line                            */
/* -------------------------------------------------------------------------- */
type Result =
  | { kind: "recent"; id: string; query: string }
  | { kind: "file"; id: string; file: BackendSearchResult }
  | {
      kind: "collection";
      id: string;
      name: string;
      fileCount: number;
      hint: string;
    }
  | { kind: "action"; id: string; label: string; shortcut?: string; glyph: string };

/* -------------------------------------------------------------------------- */
/* Action glyphs                                                               */
/* -------------------------------------------------------------------------- */
function ActionGlyph({ name }: { name: string }) {
  const props = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  if (name === "upload")
    return (
      <svg viewBox="0 0 24 24" width="14" height="14" {...props}>
        <path d="M12 16V4M7 9l5-5 5 5" />
        <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" opacity={0.65} />
      </svg>
    );
  if (name === "newCollection")
    return (
      <svg viewBox="0 0 24 24" width="14" height="14" {...props}>
        <path d="M4 9.5h5l1.6-2H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10.5a1 1 0 0 1 1-1z" />
        <path d="M12 12.5v4M14 14.5h-4" />
      </svg>
    );
  if (name === "ask")
    return (
      <svg viewBox="0 0 24 24" width="14" height="14" {...props}>
        <path d="M9 9.5a3 3 0 1 1 5 2.4c-.9.7-1.5 1.3-1.5 2.6" />
        <circle cx="12" cy="17.5" r="0.6" fill="currentColor" stroke="none" />
      </svg>
    );
  if (name === "settings")
    return (
      <svg viewBox="0 0 24 24" width="14" height="14" {...props}>
        <circle cx="12" cy="12" r="2.5" />
        <path d="M12 4v2M12 18v2M4 12h2M18 12h2M6.4 6.4l1.4 1.4M16.2 16.2l1.4 1.4M6.4 17.6l1.4-1.4M16.2 7.8l1.4-1.4" />
      </svg>
    );
  return null;
}

/* -------------------------------------------------------------------------- */
/* File tile (compact)                                                         */
/* -------------------------------------------------------------------------- */
const KIND_TONE: Record<FileKind, string> = {
  PDF: "text-fg",
  MD: "text-accent",
  DOCX: "text-fg",
  PNG: "text-muted",
  FIG: "text-fg",
  MP3: "text-muted",
  MP4: "text-muted",
  TXT: "text-muted",
  XLSX: "text-fg",
};

function MiniTile({ kind }: { kind: FileKind }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-card",
        "font-mono text-[10.5px] font-medium tracking-tight",
        KIND_TONE[kind],
      )}
    >
      {kind}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Section header                                                              */
/* -------------------------------------------------------------------------- */
function SectionHeader({ children }: { children: ReactNode }) {
  return (
    <p className="px-4 pb-2 pt-3.5 font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
      {children}
    </p>
  );
}

/* -------------------------------------------------------------------------- */
/* Highlight matched substring (case-insensitive) — used for filenames         */
/* -------------------------------------------------------------------------- */
function highlight(text: string, query: string): ReactNode {
  if (!query) return text;
  const i = text.toLowerCase().indexOf(query.toLowerCase());
  if (i === -1) return text;
  return (
    <>
      {text.slice(0, i)}
      <span className="rounded-[3px] bg-accent-subtle px-[2px] text-accent">
        {text.slice(i, i + query.length)}
      </span>
      {text.slice(i + query.length)}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Parse ts_headline snippet with [[h]]…[[/h]] markers into highlighted spans  */
/* -------------------------------------------------------------------------- */
const HEADLINE_TOKEN = /\[\[h]]([\s\S]*?)\[\[\/h]]/g;

function renderSnippet(snippet: string): ReactNode {
  if (!snippet) return null;
  const out: ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  HEADLINE_TOKEN.lastIndex = 0;
  while ((m = HEADLINE_TOKEN.exec(snippet)) !== null) {
    if (m.index > last) out.push(snippet.slice(last, m.index));
    out.push(
      <span
        key={`h-${m.index}`}
        className="rounded-[3px] bg-accent-subtle px-[2px] text-accent"
      >
        {m[1]}
      </span>,
    );
    last = m.index + m[0].length;
  }
  if (last < snippet.length) out.push(snippet.slice(last));
  return out;
}

/* -------------------------------------------------------------------------- */
/* Command palette                                                             */
/* -------------------------------------------------------------------------- */
const DEBOUNCE_MS = 220;

export function CommandPalette({
  open,
  initialQuery = "",
  onClose,
  onSelect,
  collections = [],
}: {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
  onSelect?: (result: Result) => void;
  /** Real collections from `/api/collections`, used for in-palette matching. */
  collections?: BackendCollectionSummary[];
}) {
  const reduceMotion = useReducedMotion();
  const [query, setQuery] = useState(initialQuery);
  // Real recent searches, persisted across sessions (replaces the old mock list).
  const [recents, setRecents] = useLocalStorageState<string[]>(
    "arkive.recent-searches",
    [],
  );
  const [debounced, setDebounced] = useState(initialQuery);
  const [searchResults, setSearchResults] = useState<BackendSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const requestSeqRef = useRef(0);

  const handleQueryChange = useCallback((next: string) => {
    setQuery(next);
    setSelected(0);
  }, []);

  const recordRecent = useCallback(
    (q: string) => {
      const t = q.trim();
      if (!t) return;
      setRecents((prev) => [t, ...prev.filter((x) => x !== t)].slice(0, 5));
    },
    [setRecents],
  );

  // Central selection handler. Picking a recent re-runs that search (no close);
  // anything else records the current query as a recent and forwards the pick.
  const handlePick = useCallback(
    (result: Result) => {
      if (result.kind === "recent") {
        handleQueryChange(result.query);
        inputRef.current?.focus();
        return;
      }
      recordRecent(query);
      onSelect?.(result);
      onClose();
    },
    [query, recordRecent, handleQueryChange, onSelect, onClose],
  );

  // Reset / seed query on open/close
  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => {
        handleQueryChange("");
        setSearchResults([]);
        setSearching(false);
      }, 220);
      return () => window.clearTimeout(t);
    }
    handleQueryChange(initialQuery);
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(t);
  }, [open, initialQuery, handleQueryChange]);

  // Debounce the query — kicks the real search after the user stops typing.
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query.trim()), DEBOUNCE_MS);
    return () => window.clearTimeout(t);
  }, [query]);

  // Run search whenever the debounced query changes.
  useEffect(() => {
    if (!open) return;
    if (!debounced) {
      setSearchResults([]);
      setSearching(false);
      return;
    }
    const seq = ++requestSeqRef.current;
    setSearching(true);
    apiFetch<{ results: BackendSearchResult[] }>(
      `/api/search?q=${encodeURIComponent(debounced)}&limit=20`,
    )
      .then((data) => {
        // Drop stale responses if a newer query has been kicked off.
        if (seq !== requestSeqRef.current) return;
        setSearchResults(data.results);
      })
      .catch((err) => {
        if (seq !== requestSeqRef.current) return;
        console.warn("[search] failed", err);
        setSearchResults([]);
      })
      .finally(() => {
        if (seq !== requestSeqRef.current) return;
        setSearching(false);
      });
  }, [debounced, open]);

  // Build flat results list — order: recents (empty query) / files / collections / actions
  const results: Result[] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: Result[] = [];

    if (!q) {
      recents.forEach((r, i) =>
        out.push({ kind: "recent", id: `r-${i}`, query: r }),
      );
    } else {
      searchResults.forEach((file) =>
        out.push({ kind: "file", id: `f-${file.id}`, file }),
      );

      collections
        .filter((c) => c.name.toLowerCase().includes(q))
        .slice(0, 3)
        .forEach((c) =>
          out.push({
            kind: "collection",
            id: `c-${c.id}`,
            name: c.name,
            fileCount: c.fileCount,
            hint: c.kind === "auto" ? "auto-grouped" : "collection",
          }),
        );
    }

    // Always include quick actions
    out.push(
      { kind: "action", id: "a-upload", label: "Upload files", shortcut: "U", glyph: "upload" },
      {
        kind: "action",
        id: "a-new-collection",
        label: "Create new collection",
        shortcut: "N",
        glyph: "newCollection",
      },
      {
        kind: "action",
        id: "a-ask",
        label: "Ask Atlas a question",
        shortcut: "?",
        glyph: "ask",
      },
      { kind: "action", id: "a-settings", label: "Open settings", glyph: "settings" },
    );

    return out;
  }, [query, searchResults, recents, collections]);

  // Group result indices into sections for rendering
  const sections = useMemo(() => {
    const groups: { label: string; items: { result: Result; idx: number }[] }[] = [];
    let current: (typeof groups)[number] | null = null;
    const labelOf = (r: Result) =>
      r.kind === "recent"
        ? "Recent searches"
        : r.kind === "file"
        ? "Files"
        : r.kind === "collection"
        ? "Collections"
        : "Quick actions";
    results.forEach((r, idx) => {
      const lbl = labelOf(r);
      if (!current || current.label !== lbl) {
        current = { label: lbl, items: [] };
        groups.push(current);
      }
      current.items.push({ result: r, idx });
    });
    return groups;
  }, [results]);

  // Keep selected item scrolled into view
  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-idx="${selected}"]`,
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [selected, open]);

  // Keyboard handling — global while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelected((s) => (s + 1) % Math.max(results.length, 1));
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelected((s) => (s - 1 + results.length) % Math.max(results.length, 1));
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        const picked = results[selected];
        if (picked) handlePick(picked);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, results, selected, onClose, handlePick]);

  // Lock body scroll while open
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60]">
          {/* Backdrop */}
          <motion.div
            key="backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
            onClick={onClose}
            className="absolute inset-0 bg-bg/70 backdrop-blur-md"
          />

          {/* Panel */}
          <motion.div
            key="panel"
            role="dialog"
            aria-modal="true"
            aria-label="Search command palette"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.99 }}
            transition={{ duration: 0.24, ease: EASE }}
            className={cn(
              "relative mx-auto mt-[12vh] flex max-h-[72vh] w-[92%] max-w-[640px] flex-col overflow-hidden",
              "rounded-2xl border border-line bg-surface",
              "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_7%,transparent)_inset,0_28px_60px_-22px_rgba(0,0,0,0.55),0_60px_120px_-30px_rgba(0,0,0,0.6)]",
            )}
          >
            {/* Input row */}
            <div className="flex items-center gap-3 border-b border-line/80 px-5 py-4">
              <Search size={18} strokeWidth={1.7} className="shrink-0 text-fg" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                placeholder="Search anything — files, ideas, half-remembered phrases…"
                className={cn(
                  "flex-1 bg-transparent outline-none",
                  "font-body text-[16px] tracking-[-0.005em] text-heading",
                  "placeholder:text-muted",
                )}
              />
              <span className="hidden font-mono text-[11.5px] text-muted sm:inline">
                {searching ? "searching…" : "ranked by relevance"}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className={cn(
                  "ml-1 inline-grid h-6 w-6 place-items-center rounded-md outline-none",
                  "text-muted transition-colors duration-200",
                  "hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40",
                )}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="13"
                  height="13"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.7}
                  strokeLinecap="round"
                >
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            {/* Results */}
            <ul
              ref={listRef}
              role="listbox"
              className="flex-1 overflow-y-auto py-1"
            >
              {results.length === 0 && (
                <div className="flex flex-col items-center px-6 py-12 text-center">
                  <span
                    aria-hidden
                    className="grid h-11 w-11 place-items-center rounded-full border border-line bg-card text-fg"
                  >
                    <Search size={18} strokeWidth={1.6} />
                  </span>
                  <p className="mt-5 font-heading text-[17px] font-semibold tracking-[-0.012em] text-heading">
                    Nothing matches{" "}
                    <span className="font-serif font-normal italic text-accent">
                      yet.
                    </span>
                  </p>
                  <p className="mt-2 max-w-[320px] font-body text-[13.5px] leading-[1.55] text-muted">
                    Try a phrase from inside the file, or the rough idea — Arkive
                    will read between the lines.
                  </p>
                </div>
              )}

              {sections.map((section) => (
                <div key={section.label} className="pb-1">
                  <SectionHeader>{section.label}</SectionHeader>
                  {section.items.map(({ result, idx }) => (
                    <ResultRow
                      key={result.id}
                      result={result}
                      query={query}
                      active={selected === idx}
                      onMouseEnter={() => setSelected(idx)}
                      onClick={() => handlePick(result)}
                      idx={idx}
                    />
                  ))}
                </div>
              ))}
            </ul>

            {/* Footer */}
            <div className="flex items-center justify-between gap-4 border-t border-line/80 bg-bg/60 px-4 py-3">
              <div className="flex items-center gap-4 font-mono text-[11.5px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="rounded border border-line bg-card px-1.5 py-0.5 text-[10.5px] text-fg">
                    ↑↓
                  </kbd>
                  navigate
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="rounded border border-line bg-card px-1.5 py-0.5 text-[10.5px] text-fg">
                    ↵
                  </kbd>
                  open
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <kbd className="rounded border border-line bg-card px-1.5 py-0.5 text-[10.5px] text-fg">
                    esc
                  </kbd>
                  close
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11.5px] text-muted">
                <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />
                semantic mode
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/* Result row                                                                  */
/* -------------------------------------------------------------------------- */
function ResultRow({
  result,
  query,
  active,
  onMouseEnter,
  onClick,
  idx,
}: {
  result: Result;
  query: string;
  active: boolean;
  onMouseEnter: () => void;
  onClick: () => void;
  idx: number;
}) {
  return (
    <li
      role="option"
      aria-selected={active}
      data-idx={idx}
      onMouseEnter={onMouseEnter}
      onClick={onClick}
      className={cn(
        "group mx-2 flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2",
        "transition-colors duration-150",
        active ? "bg-card" : "hover:bg-card/55",
      )}
    >
      {/* Left glyph */}
      {result.kind === "file" ? (
        <MiniTile kind={kindForName(result.file.name)} />
      ) : result.kind === "collection" ? (
        <span
          aria-hidden
          className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line bg-card"
        >
          <span className="relative h-3.5 w-3.5">
            <span className="absolute inset-x-0 top-0 h-[3px] rounded-[1px] bg-accent/80" />
            <span className="absolute inset-x-0.5 top-[5px] h-[3px] rounded-[1px] bg-accent/45" />
            <span className="absolute inset-x-1 top-[10px] h-[3px] rounded-[1px] bg-accent/20" />
          </span>
        </span>
      ) : result.kind === "recent" ? (
        <span
          aria-hidden
          className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line bg-card text-muted"
        >
          <svg
            viewBox="0 0 24 24"
            width="13"
            height="13"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3 12a9 9 0 1 0 9-9" />
            <path d="M3 7v5h5" />
          </svg>
        </span>
      ) : (
        <span
          aria-hidden
          className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line bg-card text-muted"
        >
          <ActionGlyph name={result.glyph} />
        </span>
      )}

      {/* Body */}
      <div className="min-w-0 flex-1">
        {result.kind === "file" && (
          <>
            <span className="block truncate font-mono text-[14px] tracking-[-0.002em] text-heading">
              {highlight(result.file.name, query)}
            </span>
            <span className="mt-0.5 block truncate font-body text-[13px] text-muted">
              {result.file.snippet
                ? renderSnippet(result.file.snippet)
                : `${formatBytes(result.file.size)} · ${result.file.status}`}
            </span>
          </>
        )}
        {result.kind === "collection" && (
          <>
            <span className="block truncate font-heading text-[14.5px] font-semibold tracking-[-0.01em] text-heading">
              {highlight(result.name, query)}
            </span>
            <span className="mt-0.5 block truncate font-body text-[13px] text-muted">
              {result.fileCount} files · {result.hint}
            </span>
          </>
        )}
        {result.kind === "recent" && (
          <span className="block truncate font-body text-[14px] tracking-[-0.003em] text-fg">
            {result.query}
          </span>
        )}
        {result.kind === "action" && (
          <span className="block truncate font-body text-[14px] font-medium tracking-[-0.003em] text-heading">
            {result.label}
          </span>
        )}
      </div>

      {/* Right meta */}
      {result.kind === "file" && (
        <span className="hidden shrink-0 font-mono text-[11.5px] tabular-nums text-muted md:inline">
          {formatBytes(result.file.size)}
        </span>
      )}
      {result.kind === "action" && result.shortcut && (
        <kbd className="hidden rounded border border-line bg-card px-2 py-0.5 font-mono text-[11px] text-fg md:inline">
          {result.shortcut}
        </kbd>
      )}
      {active && (
        <span
          className={cn(
            "ml-1 hidden shrink-0 font-mono text-[11.5px] text-accent sm:inline",
          )}
        >
          ↵
        </span>
      )}
    </li>
  );
}

export default CommandPalette;
