"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  apiFetch,
  addFileToCollection,
  removeFileFromCollection,
  downloadFile,
  getFileDownloadUrl,
  type BackendCollection,
  type BackendCollectionSummary,
  type BackendFile,
} from "@/lib/api";
import { formatBytes, kindForName, type FileItem } from "./data";
import { useDashboardOptional } from "./DashboardChrome";
import { MarkdownAnswer } from "./MarkdownAnswer";
import { Spinner } from "./Spinner";

const EASE = [0.25, 0.1, 0.25, 1] as const;

type LoadState = "loading" | "ready" | "error";

/* What kind of preview to render, derived from the file's mime type. */
type PreviewKind = "pdf" | "image" | "audio" | "video" | "text" | "none";

function previewKind(mime: string, hasText: boolean): PreviewKind {
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("text/") || hasText) return "text";
  return "none";
}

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

  const [state, setState] = useState<LoadState>("loading");
  const [detail, setDetail] = useState<BackendFile | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [memberBusy, setMemberBusy] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  const fileId = file?.id ?? null;

  // Reset transient UI when the modal closes.
  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => {
        setState("loading");
        setDetail(null);
        setPreviewUrl(null);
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

  // Fetch full detail + a preview URL when a file is opened.
  useEffect(() => {
    if (!open || !fileId) return;
    let cancelled = false;
    setState("loading");
    (async () => {
      try {
        const { file: full } = await apiFetch<{ file: BackendFile }>(
          `/api/files/${fileId}`,
        );
        if (cancelled) return;
        setDetail(full);

        const kind = previewKind(full.mime, Boolean(full.extractedText));
        // Text renders from extractedText; everything else needs a signed URL.
        if (kind !== "none" && kind !== "text") {
          try {
            const url = await getFileDownloadUrl(fileId);
            if (!cancelled) setPreviewUrl(url);
          } catch {
            /* preview is best-effort; download still works */
          }
        }
        if (!cancelled) setState("ready");
      } catch {
        if (!cancelled) setState("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, fileId]);

  const handleDownload = useCallback(async () => {
    if (!fileId) return;
    setBusy(true);
    try {
      await downloadFile(fileId);
    } catch {
      /* swallow — surfaced by the disabled state resetting */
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
  const kindLabel = previewKind(detail?.mime ?? "", Boolean(detail?.extractedText));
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

          <div className="absolute inset-0 grid place-items-center px-4 py-6">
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
                "relative flex max-h-[92vh] w-[95%] max-w-[1040px] flex-col overflow-hidden rounded-2xl",
                "border border-line bg-surface",
                "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_7%,transparent)_inset,0_28px_60px_-22px_rgba(0,0,0,0.55),0_60px_120px_-30px_rgba(0,0,0,0.6)]",
              )}
            >
              {/* Header */}
              <div className="flex items-start gap-3 border-b border-line/80 px-6 py-4">
                <span
                  aria-hidden
                  className={cn(
                    "grid h-9 w-9 shrink-0 place-items-center rounded-md border border-line bg-card",
                    "font-mono text-[10.5px] font-medium tracking-tight text-fg",
                  )}
                >
                  {kind}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-mono text-[15px] tracking-[-0.002em] text-heading">
                    {name || "Loading…"}
                  </h2>
                  <p className="mt-0.5 font-body text-[12.5px] text-fg">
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
                          label="Copy link"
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

              {/* Preview — neutral viewer canvas (Google-Drive style) */}
              <div className="relative min-h-[300px] flex-1 overflow-auto bg-[color-mix(in_oklab,var(--heading)_5%,var(--bg))]">
                {state === "loading" && (
                  <div className="grid h-full min-h-[260px] place-items-center">
                    <Spinner size={28} />
                  </div>
                )}

                {state === "error" && (
                  <div className="grid h-full min-h-[260px] place-items-center">
                    <span className="font-body text-[14px] text-muted">
                      Couldn&apos;t load this file.
                    </span>
                  </div>
                )}

                {state === "ready" && detail && (
                  <FilePreview kind={kindLabel} url={previewUrl} detail={detail} />
                )}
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

              {/* Actions — Share (secondary) + Download (primary). Destructive
                  actions live in the header "More" menu (Drive/Dropbox practice). */}
              <div className="flex items-center justify-end gap-1.5 border-t border-line/80 bg-bg/60 px-5 py-3.5">
                {d && (
                  <button
                    type="button"
                    onClick={() => file && d.openShare(file)}
                    disabled={state !== "ready" || !file}
                    className={cn(
                      "inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 outline-none",
                      "font-body text-[14px] font-medium text-heading",
                      "transition-colors duration-200 hover:border-line-strong hover:bg-card",
                      "focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-40",
                    )}
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="18" cy="5" r="2.5" />
                      <circle cx="6" cy="12" r="2.5" />
                      <circle cx="18" cy="19" r="2.5" />
                      <path d="M8.2 10.8 15.8 6.2M8.2 13.2l7.6 4.6" />
                    </svg>
                    Share
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={state !== "ready" || busy}
                  className={cn(
                    "inline-flex h-10 items-center gap-2 rounded-full bg-accent px-5 outline-none",
                    "font-body text-[14px] font-medium text-accent-on",
                    "shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_1px_2px_rgba(0,0,0,0.16)]",
                    "transition-[background-color,opacity] duration-200 hover:bg-accent-hover",
                    "focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50",
                  )}
                >
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 4v10m0 0l-4-4m4 4l4-4M5 20h14" />
                  </svg>
                  {busy ? "Working…" : "Download"}
                </button>
              </div>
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

  return (
    <div className="relative flex flex-wrap items-center gap-2 border-t border-line/80 bg-bg/40 px-5 py-3">
      <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
        Collections
      </span>

      {memberships.length === 0 && (
        <span className="font-body text-[13px] text-fg">
          Not in any collection yet.
        </span>
      )}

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

/* -------------------------------------------------------------------------- */
/* Preview pane — type-aware                                                   */
/* -------------------------------------------------------------------------- */
function FilePreview({
  kind,
  url,
  detail,
}: {
  kind: PreviewKind;
  url: string | null;
  detail: BackendFile;
}) {
  if (kind === "pdf") {
    // `#toolbar=0&navpanes=0&view=FitH` hides the browser's built-in PDF
    // toolbar (page nav / zoom / print / download) so it doesn't clash with
    // our own header + footer, and fits the page to width — Google-Drive feel.
    return url ? (
      <iframe
        src={`${url}#toolbar=0&navpanes=0&view=FitH`}
        title={detail.name}
        className="h-full min-h-[62vh] w-full border-0 bg-transparent"
      />
    ) : (
      <PreviewFallback label="Preview unavailable" />
    );
  }

  if (kind === "image") {
    return url ? (
      <div className="grid h-full min-h-[62vh] place-items-center p-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={detail.name}
          className="max-h-[66vh] w-auto max-w-full rounded-lg object-contain shadow-[0_20px_50px_-20px_rgba(0,0,0,0.55)]"
        />
      </div>
    ) : (
      <PreviewFallback label="Preview unavailable" />
    );
  }

  if (kind === "audio") {
    const transcript = detail.extractedText?.trim();
    return url ? (
      <div className="flex flex-col gap-7 px-6 py-8">
        <div className="grid place-items-center">
          <audio controls src={url} className="w-full max-w-[520px]" />
        </div>
        {transcript && <TranscriptBlock text={transcript} />}
      </div>
    ) : (
      <PreviewFallback label="Preview unavailable" />
    );
  }

  if (kind === "video") {
    const transcript = detail.extractedText?.trim();
    return url ? (
      <div className="flex flex-col gap-7 p-6">
        <div className="grid place-items-center">
          <video
            controls
            src={url}
            className="max-h-[58vh] w-full max-w-full rounded-lg bg-black shadow-[0_20px_50px_-20px_rgba(0,0,0,0.55)]"
          />
        </div>
        {transcript && <TranscriptBlock text={transcript} />}
      </div>
    ) : (
      <PreviewFallback label="Preview unavailable" />
    );
  }

  if (kind === "text") {
    const text = detail.extractedText?.trim();
    return text ? (
      <div className="mx-auto max-w-[680px] px-6 py-7">
        <MarkdownAnswer text={text} sources={[]} onJumpToSource={() => {}} />
      </div>
    ) : (
      <PreviewFallback label="No text preview" />
    );
  }

  return <PreviewFallback label="No preview available — download to view" />;
}

/* Transcript shown under an audio/video player (Phase 11 — Voxtral output). */
function TranscriptBlock({ text }: { text: string }) {
  return (
    <div className="mx-auto w-full max-w-[680px]">
      <div className="mb-3 flex items-center gap-2">
        <svg
          viewBox="0 0 24 24"
          width="14"
          height="14"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.6}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-accent"
          aria-hidden
        >
          <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z" />
          <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
        </svg>
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
          Transcript
        </span>
      </div>
      <p className="whitespace-pre-wrap break-words font-body text-[14px] leading-[1.75] text-fg">
        {text}
      </p>
    </div>
  );
}

function PreviewFallback({ label }: { label: string }) {
  return (
    <div className="grid h-full min-h-[200px] place-items-center">
      <div className="flex flex-col items-center gap-3 text-center">
        <span
          aria-hidden
          className="grid h-12 w-12 place-items-center rounded-xl border border-line bg-card text-muted"
        >
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="M14 3v4a1 1 0 0 0 1 1h4" />
            <path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z" />
          </svg>
        </span>
        <span className="font-body text-[13.5px] text-muted">{label}</span>
      </div>
    </div>
  );
}

export default FileDetailModal;
