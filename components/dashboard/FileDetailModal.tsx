"use client";

import { AskThisFileButton } from "./AskThisFileButton";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Download } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  apiFetch,
  addFileToCollection,
  removeFileFromCollection,
  downloadFile,
  type BackendCollection,
  type BackendCollectionSummary,
  type BackendFile,
} from "@/lib/api";
import { formatBytes, kindForName, type FileItem } from "./data";
import { useDashboardOptional } from "./DashboardChrome";
import { FilePreview, PreviewLoading, PreviewMessage } from "./FilePreview";
import { PdfPagePreparation } from "./PdfPagePreparation";
import { ScreenshotTextActions } from "./ScreenshotTextActions";

const EASE = [0.25, 0.1, 0.25, 1] as const;

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

/* -------------------------------------------------------------------------- */
/* Modal                                                                       */
/* -------------------------------------------------------------------------- */
export function FileDetailModal({
  open,
  file,
  onClose,
  collections = [],
  onMembershipChanged,
}: {
  open: boolean;
  /** The list-row file that was clicked (id + name + kind). Full detail is fetched on open. */
  file: FileItem | null;
  onClose: () => void;
  /** All the user's collections (used to populate the "Add to collection" menu). */
  collections?: BackendCollectionSummary[];
  /** Called after the file's collection membership changes so counts refetch. */
  onMembershipChanged?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  // Optional: the viewer is also mounted on the Ask page (outside the workspace
  // provider). There it degrades to view + download only.
  const d = useDashboardOptional();

  const [loaded, setDetail] = useState<BackendFile | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [downloadError, setDownloadError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [memberBusy, setMemberBusy] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  const fileId = file?.id ?? null;
  const autoCollectionId = file?.autoCollectionId;
  const detail = loaded?.id === fileId ? loaded : null;
  const state = detail ? "ready" : fileId && failedId === fileId ? "error" : "loading";

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement;
    closeRef.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [open]);

  // Reset transient UI when the modal closes.
  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => {
        setDetail(null);
        setFailedId(null);
        setDownloadError(false);
        setBusy(false);
        setAddOpen(false);
        setMemberBusy(false);
        setMoreOpen(false);
      }, 220);
      return () => window.clearTimeout(t);
    }
  }, [open]);

  // Close the header "More" menu on outside click.
  useEffect(() => {
    if (!moreOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMoreOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [moreOpen]);

  // Body scroll-lock + Esc to close (mirrors CreateCollectionDialog).
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !fileId) return;
    const controller = new AbortController();
    const { signal } = controller;
    void apiFetch<{ file: BackendFile }>(`/api/files/${fileId}`, { signal }).then(({ file: full }) => {
      if (!signal.aborted) {
        setDetail(full);
        setFailedId(null);
      }
    }).catch(() => {
      if (!signal.aborted) setFailedId(fileId);
    });
    return () => controller.abort();
  }, [open, fileId, attempt, autoCollectionId]);

  const handleDownload = useCallback(async () => {
    if (!fileId) return;
    setBusy(true);
    setDownloadError(false);
    try {
      await downloadFile(fileId);
    } catch {
      setDownloadError(true);
    } finally {
      setBusy(false);
    }
  }, [fileId]);

  const handleAddToCollection = useCallback(
    async (col: BackendCollectionSummary) => {
      if (!fileId) return;
      setMemberBusy(true);
      try {
        await addFileToCollection(col.id, fileId);
        setDetail((prev) =>
          prev
            ? {
                ...prev,
                collections: [
                  ...(prev.collections ?? []),
                  { id: col.id, name: col.name, slug: col.slug, kind: col.kind },
                ],
              }
            : prev,
        );
        onMembershipChanged?.();
      } catch {
        /* best-effort */
      } finally {
        setMemberBusy(false);
        setAddOpen(false);
      }
    },
    [fileId, onMembershipChanged],
  );

  const handleRemoveFromCollection = useCallback(
    async (col: BackendCollection) => {
      if (!fileId) return;
      setMemberBusy(true);
      try {
        await removeFileFromCollection(col.id, fileId);
        setDetail((prev) =>
          prev
            ? {
                ...prev,
                collections: (prev.collections ?? []).filter(
                  (c) => c.id !== col.id,
                ),
              }
            : prev,
        );
        onMembershipChanged?.();
      } catch {
        /* best-effort */
      } finally {
        setMemberBusy(false);
      }
    },
    [fileId, onMembershipChanged],
  );

  const name = file?.name ?? detail?.name ?? "";
  const kind = file?.kind ?? (name ? kindForName(name) : "TXT");
  const typeLabel = name.includes(".") ? name.split(".").pop()?.slice(0, 6).toUpperCase() || kind : kind;
  const collection = detail?.collections?.[0]?.name ?? null;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
            onClick={onClose}
            className="absolute inset-0 bg-bg/70 backdrop-blur-md"
          />

          <div className="pointer-events-none absolute inset-0 grid place-items-center sm:px-6 sm:py-5">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={name || "File details"}
              initial={
                reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.99 }}
              transition={{ duration: 0.22, ease: EASE }}
              className={cn(
                "pointer-events-auto relative flex h-full w-full max-w-[1180px] flex-col overflow-hidden sm:h-[92dvh] sm:max-h-[840px] sm:rounded-xl",
                "border border-line bg-surface",
                "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_7%,transparent)_inset,0_28px_60px_-22px_rgba(0,0,0,0.55),0_60px_120px_-30px_rgba(0,0,0,0.6)]",
              )}
            >
              {/* Header */}
              <div className="flex shrink-0 items-center gap-2.5 border-b border-line bg-surface px-3 py-3 sm:gap-3 sm:px-5">
                <span
                  aria-hidden
                  className={cn(
                    "grid size-10 shrink-0 place-items-center rounded-lg border border-accent-border bg-accent-subtle text-accent",
                    "font-mono text-[10px] font-semibold tracking-tight",
                  )}
                >
                  {typeLabel}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-heading text-sm font-semibold tracking-tight text-heading sm:text-[16px]">
                    {name || "Loading…"}
                  </h2>
                  <p className="mt-0.5 truncate font-body text-xs text-muted">
                    {detail
                      ? [
                          formatBytes(detail.size),
                          formatDate(detail.createdAt),
                          collection,
                        ]
                          .filter(Boolean)
                          .join("  ·  ")
                      : " "}
                  </p>
                </div>

                {d && detail && state === "ready" && <AskThisFileButton key={detail.id} fileId={detail.id} compact />}
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={state !== "ready" || busy}
                  aria-label="Download"
                  className="inline-flex h-8 shrink-0 items-center gap-2 rounded-md border border-accent-border bg-accent-subtle px-2.5 text-xs font-medium text-accent transition-colors hover:bg-accent hover:text-accent-on focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-50 sm:px-3"
                >
                  <Download size={15} aria-hidden="true" />
                  <span className="hidden sm:inline">{busy ? "Preparing…" : "Download"}</span>
                </button>

                {/* Header "More" menu — Rename / Copy link / Delete (Drive-style).
                    Only when the workspace context is present (hidden on Ask). */}
                {d && (
                <div ref={moreRef} className="relative shrink-0">
                  <button
                    type="button"
                    aria-label="More actions"
                    aria-haspopup="menu"
                    aria-expanded={moreOpen}
                    onClick={() => setMoreOpen((v) => !v)}
                    disabled={state !== "ready" || !file}
                    className={cn(
                      "inline-grid h-8 w-8 place-items-center rounded-md outline-none",
                      "text-muted transition-colors duration-200",
                      "hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-40",
                      moreOpen && "bg-card text-heading",
                    )}
                  >
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden>
                      <circle cx="12" cy="5" r="1.7" />
                      <circle cx="12" cy="12" r="1.7" />
                      <circle cx="12" cy="19" r="1.7" />
                    </svg>
                  </button>
                  <AnimatePresence>
                    {moreOpen && file && (
                      <motion.div
                        role="menu"
                        initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.99 }}
                        transition={{ duration: 0.16, ease: EASE }}
                        className="absolute right-0 top-[calc(100%+6px)] z-20 w-[188px] overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-[0_18px_40px_-22px_rgba(0,0,0,0.55)]"
                      >
                        <MoreItem
                          label="Rename"
                          d="M4 20h4l10-10a2 2 0 0 0-2.8-2.8L5.2 17.2 4 20z"
                          onClick={() => {
                            setMoreOpen(false);
                            d.openRename(file);
                          }}
                        />
                        <MoreItem
                          label="Share"
                          d="M9 15l6-6M10.5 6.5l1.2-1.2a3.5 3.5 0 0 1 5 5l-1.2 1.2M13.5 17.5l-1.2 1.2a3.5 3.5 0 0 1-5-5l1.2-1.2"
                          onClick={() => {
                            setMoreOpen(false);
                            d.openShare(file);
                          }}
                        />
                        <div className="my-1 h-px bg-line/70" />
                        <MoreItem
                          label="Delete"
                          d="M4.5 6.5h15M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5"
                          onClick={() => {
                            setMoreOpen(false);
                            d.requestDelete(file);
                          }}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
                )}

                <button
                  type="button"
                  ref={closeRef}
                  onClick={onClose}
                  aria-label="Close"
                  className={cn(
                    "inline-grid h-8 w-8 shrink-0 place-items-center rounded-md outline-none",
                    "text-muted transition-colors duration-200",
                    "hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40",
                  )}
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {downloadError && (
                <p role="alert" className="border-b border-line bg-surface px-5 py-2 text-sm text-fg">
                  Download failed. Try the Download button again.
                </p>
              )}
              <div className="relative min-h-0 flex-1 overflow-auto bg-bg">
                {state === "loading" && <PreviewLoading />}
                {state === "error" && (
                  <PreviewMessage
                    message="Couldn’t load this file."
                    showDownload={false}
                    onRetry={() => {
                      setFailedId(null);
                      setAttempt((value) => value + 1);
                    }}
                  />
                )}
                {detail?.mime === "application/pdf" && <PdfPagePreparation key={detail.id} fileId={detail.id} />}
                {detail?.mime.startsWith("image/") && <div className="px-4 pb-2"><ScreenshotTextActions key={detail.id} fileId={detail.id} /></div>}
                {detail && <FilePreview key={detail.id} file={detail} />}
              </div>

              {/* Collection membership */}
              {state === "ready" && detail && (
                <CollectionBar
                  memberships={detail.collections ?? []}
                  allCollections={collections}
                  busy={memberBusy}
                  addOpen={addOpen}
                  onToggleAdd={() => setAddOpen((v) => !v)}
                  onAdd={handleAddToCollection}
                  onRemove={handleRemoveFromCollection}
                />
              )}

            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/* Collection membership bar                                                   */
/*                                                                             */
/* Chips for every collection the file is in. Manual ones can be removed (✕);  */
/* auto ones are managed by the categoriser and read-only. "Add to collection" */
/* lists the user's manual collections the file isn't already in.              */
/* -------------------------------------------------------------------------- */
function CollectionBar({
  memberships,
  allCollections,
  busy,
  addOpen,
  onToggleAdd,
  onAdd,
  onRemove,
}: {
  memberships: BackendCollection[];
  allCollections: BackendCollectionSummary[];
  busy: boolean;
  addOpen: boolean;
  onToggleAdd: () => void;
  onAdd: (c: BackendCollectionSummary) => void;
  onRemove: (c: BackendCollection) => void;
}) {
  const memberIds = new Set(memberships.map((m) => m.id));
  const addable = allCollections.filter(
    (c) => c.kind === "manual" && !memberIds.has(c.id),
  );

  if (!memberships.length && !addable.length) return null;

  return (
    <div className="relative flex flex-wrap items-center gap-2 border-t border-line/80 bg-bg/40 px-5 py-3">
      <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
        Collections
      </span>

      {memberships.map((m) => (
        <span
          key={m.id}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1",
            "border-line bg-card font-body text-[12.5px] text-fg",
          )}
        >
          {m.name}
          {m.kind === "manual" ? (
            <button
              type="button"
              aria-label={`Remove from ${m.name}`}
              disabled={busy}
              onClick={() => onRemove(m)}
              className="inline-grid h-4 w-4 place-items-center rounded-full text-muted outline-none transition-colors duration-150 hover:text-heading disabled:opacity-50"
            >
              <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          ) : (
            <span
              aria-hidden
              title="Auto-grouped"
              className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted"
            >
              auto
            </span>
          )}
        </span>
      ))}

      {addable.length > 0 && (
        <div className="relative">
          <button
            type="button"
            disabled={busy}
            onClick={onToggleAdd}
            className={cn(
              "inline-flex items-center gap-1 rounded-full border border-dashed border-line px-2.5 py-1 outline-none",
              "font-body text-[12.5px] text-muted transition-colors duration-150",
              "hover:border-line-strong hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-50",
            )}
          >
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add to collection
          </button>

          {addOpen && (
            <div
              role="menu"
              className={cn(
                "absolute bottom-[calc(100%+6px)] left-0 z-10 max-h-[240px] w-[220px] overflow-auto rounded-xl p-1.5",
                "border border-line bg-surface",
                "shadow-[0_18px_40px_-22px_rgba(0,0,0,0.55)]",
              )}
            >
              {addable.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="menuitem"
                  disabled={busy}
                  onClick={() => onAdd(c)}
                  className={cn(
                    "flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left outline-none",
                    "font-body text-[13.5px] text-heading transition-colors duration-150",
                    "hover:bg-card focus-visible:bg-card disabled:opacity-50",
                  )}
                >
                  <span className="truncate">{c.name}</span>
                  <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted">
                    {c.fileCount}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Header "More" menu row                                                       */
/* -------------------------------------------------------------------------- */
function MoreItem({
  label,
  d,
  onClick,
}: {
  label: string;
  d: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onClick}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left outline-none",
        "font-body text-[13.5px] text-heading transition-colors duration-150",
        "hover:bg-card focus-visible:bg-card",
      )}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className="text-muted">
        <path d={d} />
      </svg>
      {label}
    </button>
  );
}

export default FileDetailModal;
