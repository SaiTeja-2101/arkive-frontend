"use client";

import { useMemo, useState } from "react";
import {
  motion,
  useReducedMotion,
  AnimatePresence,
  type Variants,
} from "framer-motion";
import { cn } from "@/lib/utils";
import {
  IMAGE_TEXT_LABELS,
  PROCESSING_LABELS,
  type Collection,
  type FileItem,
  type FileKind,
  type UploadJob,
} from "./data";
import type { BackendCollectionSummary } from "@/lib/api";
import { SelectCheck } from "./FileSelection";
import { FileActionsMenu } from "./FileActionsMenu";

export const COLLECTION_HINTS: Record<string, string> = {
  resumes: "CVs, resumes, cover letters",
  invoices: "bills, receipts, statements",
  notes: "class & study notes",
  papers: "essays, articles, research",
  screenshots: "photos, screenshots, figures",
  contracts: "agreements & legal docs",
  code: "source code & READMEs",
  other: "everything else",
};

// All 8 auto-categories in the order we want to display them when populated
// counts are tied. Non-empty collections still sort to the front by count.
export const ALL_AUTO_SLUGS: Array<{ slug: string; name: string }> = [
  { slug: "resumes", name: "Resumes" },
  { slug: "notes", name: "Notes" },
  { slug: "papers", name: "Papers" },
  { slug: "invoices", name: "Invoices" },
  { slug: "code", name: "Code" },
  { slug: "contracts", name: "Contracts" },
  { slug: "screenshots", name: "Images" },
  { slug: "other", name: "Other" },
];

function relativeUpdated(iso: string | null): string {
  if (!iso) return "no files yet";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `updated ${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `updated ${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `updated ${day}d ago`;
  const wk = Math.floor(day / 7);
  if (wk < 5) return `updated ${wk}w ago`;
  return "updated long ago";
}

function backendToUiCollection(c: BackendCollectionSummary): Collection {
  return {
    id: c.id,
    slug: c.slug,
    name: c.name,
    fileCount: c.fileCount,
    // We don't aggregate file sizes per collection in v1; the tile copes when
    // size is an empty string (see rendering below).
    size: "",
    updated: relativeUpdated(c.lastGrowAt),
    hint: COLLECTION_HINTS[c.slug] ?? (c.kind === "auto" ? "auto-detected" : "manual"),
  };
}

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* File type tile                                                              */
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

export function FileTile({
  kind,
  size = 40,
  thumbUrl,
}: {
  kind: FileKind;
  size?: number;
  /** When set (image files), render the real thumbnail instead of the kind chip. */
  thumbUrl?: string | null;
}) {
  if (thumbUrl) {
    return (
      <span
        aria-hidden
        className="block shrink-0 overflow-hidden rounded-md border border-line bg-card"
        style={{ width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={thumbUrl}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-md border border-line bg-card",
        "font-mono text-[11px] font-medium tracking-tight",
        KIND_TONE[kind],
      )}
      style={{ width: size, height: size }}
    >
      {kind}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* View toggle                                                                 */
/* -------------------------------------------------------------------------- */
type View = "list" | "grid";

function ViewToggle({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  return (
    <div className="relative inline-flex h-8 items-center rounded-full border border-line bg-card/60 p-0.5">
      {(["list", "grid"] as const).map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          className={cn(
            "relative z-10 inline-flex h-7 items-center px-3 rounded-full outline-none",
            "font-mono text-[11px] uppercase tracking-[0.16em]",
            "transition-colors duration-200",
            view === v ? "text-heading" : "text-muted hover:text-fg",
            "focus-visible:ring-2 focus-visible:ring-accent/40",
          )}
        >
          {view === v && (
            <motion.span
              layoutId="view-pill"
              className="absolute inset-0 -z-10 rounded-full bg-surface shadow-[0_1px_0_rgba(255,255,255,0.06)_inset,0_1px_2px_rgba(0,0,0,0.08)]"
              transition={{ duration: 0.25, ease: EASE }}
            />
          )}
          {v}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Hover actions                                                               */
/* -------------------------------------------------------------------------- */
function HoverActions({
  file,
  onOpen,
  onDownload,
}: {
  file: FileItem;
  onOpen: () => void;
  onDownload: () => void;
}) {
  const actions = [
    { k: "open", label: "Open", d: "M5 12h14M13 6l6 6-6 6", fn: onOpen },
    {
      k: "download",
      label: "Download",
      d: "M12 4v10m0 0l-4-4m4 4l4-4M5 20h14",
      fn: onDownload,
    },
  ] as const;

  return (
    <div
      className={cn(
        // Always visible on desktop (was hover-only) — these are primary
        // affordances, not easter eggs.
        "ml-2 hidden shrink-0 items-center gap-1 md:inline-flex",
      )}
    >
      {actions.map((a) => (
        <button
          key={a.k}
          type="button"
          aria-label={a.label}
          onClick={(e) => {
            e.stopPropagation();
            a.fn();
          }}
          className={cn(
            "inline-grid h-9 w-9 place-items-center rounded-lg outline-none",
            "border border-transparent text-muted transition-colors duration-200",
            "hover:border-line hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40",
          )}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={a.d} />
          </svg>
        </button>
      ))}
      <FileActionsMenu file={file} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Static file row                                                             */
/* -------------------------------------------------------------------------- */
export function FileRow({
  file,
  onOpen,
  onDownload,
  selected,
  selectionActive,
  onToggleSelect,
}: {
  file: FileItem;
  onOpen: () => void;
  onDownload: () => void;
  /** Selection wiring (multi-select). When `onToggleSelect` is set, the row is selectable. */
  selected?: boolean;
  selectionActive?: boolean;
  onToggleSelect?: () => void;
}) {
  const selectable = Boolean(onToggleSelect);
  const handleClick = () => {
    if (selectable && selectionActive) onToggleSelect!();
    else onOpen();
  };
  return (
    <li className="group">
      <div
        role="button"
        tabIndex={0}
        aria-label={`Open ${file.name}`}
        onClick={handleClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleClick();
          }
        }}
        className={cn(
          "flex w-full cursor-pointer items-center gap-4 rounded-lg px-2.5 py-3 text-left outline-none",
          "transition-colors duration-200",
          "hover:bg-card focus-visible:bg-card focus-visible:ring-2 focus-visible:ring-accent/40",
          selected && "bg-accent-subtle/25",
        )}
      >
        {selectable && (
          <div
            className={cn(
              "transition-opacity duration-150",
              selected || selectionActive
                ? "opacity-100"
                : "opacity-0 group-hover:opacity-100",
            )}
          >
            <SelectCheck checked={Boolean(selected)} onToggle={onToggleSelect!} />
          </div>
        )}
        <FileTile kind={file.kind} thumbUrl={file.thumbUrl} />

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="truncate font-mono text-[14px] tracking-[-0.002em] text-heading">
              {file.name}
            </span>
            {file.collection && (
              <span className="hidden shrink-0 font-body text-[12.5px] text-muted md:inline">
                · {file.collection}
              </span>
            )}
          </div>
          {file.preview ? (
            <p className="mt-1 line-clamp-1 font-body text-[13.5px] leading-[1.55] text-muted">
              {file.preview}
            </p>
          ) : (
            <p className="mt-1 font-mono text-[12px] tracking-tight text-muted">
              {file.size}
            </p>
          )}
        </div>

        {file.tags && (
          <div className="hidden shrink-0 items-center gap-1.5 md:flex">
            {file.tags.slice(0, 2).map((t) => (
              <span
                key={t}
                className="rounded-full border border-line bg-card/70 px-2 py-0.5 font-mono text-[11px] tracking-tight text-fg"
              >
                {t}
              </span>
            ))}
          </div>
        )}

        <span className="hidden w-[120px] shrink-0 text-right font-mono text-[12px] tabular-nums text-muted md:inline">
          {file.opened}
        </span>

        <HoverActions file={file} onOpen={onOpen} onDownload={onDownload} />
      </div>
    </li>
  );
}

/* -------------------------------------------------------------------------- */
/* Upload row — appears at top of Recent during/after upload                   */
/* -------------------------------------------------------------------------- */
function UploadInlineRow({
  job,
  onCancel,
}: {
  job: UploadJob;
  onCancel: (id: string) => void;
}) {
  const isUploading = job.stage === "uploading";
  const isProcessing = job.stage === "processing";
  const isReady = job.stage === "ready";

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.32, ease: EASE }}
      className={cn(
        "group relative rounded-lg",
        // Faint sage edge while in-flight, fades on ready
        isReady ? "bg-transparent" : "bg-accent-subtle/30",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-4 rounded-lg px-2.5 py-3 transition-colors duration-200",
          isReady && "hover:bg-card",
        )}
      >
        <FileTile kind={job.kind} />

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="truncate font-mono text-[14px] tracking-[-0.002em] text-heading">
              {job.name}
            </span>
            {job.collection && (
              <span className="hidden shrink-0 font-body text-[12.5px] text-muted md:inline">
                · {job.collection}
              </span>
            )}
          </div>

          {/* Status line */}
          <div className="mt-1.5 flex items-center gap-2.5">
            {isUploading && (
              <>
                <div className="relative h-[3px] w-full max-w-[280px] overflow-hidden rounded-full bg-card">
                  <motion.div
                    className="absolute inset-y-0 left-0 rounded-full bg-accent"
                    initial={{ width: 0 }}
                    animate={{ width: `${job.progress}%` }}
                    transition={{ duration: 0.18, ease: EASE }}
                  />
                </div>
                <span className="font-mono text-[12px] tabular-nums text-fg">
                  Uploading · {Math.round(job.progress)}%
                </span>
              </>
            )}

            {isProcessing && job.step && (
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="relative h-1.5 w-1.5">
                  <span className="absolute inset-0 rounded-full bg-accent" />
                  <span className="absolute inset-0 animate-ping rounded-full bg-accent/60" />
                </span>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={job.step}
                    initial={{ opacity: 0, y: 2 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -2 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className="font-mono text-[12.5px] tracking-tight text-accent"
                  >
                    {PROCESSING_LABELS[job.step]}
                  </motion.span>
                </AnimatePresence>
              </span>
            )}

            {(job.stage === "paused" || job.stage === "error") && (
              <p className="text-xs text-fg/80">{job.message}</p>
            )}
            {isReady && (
              <span className="inline-flex flex-wrap items-center gap-1.5 font-body text-[12.5px] text-fg">
                <span
                  aria-hidden
                  className="grid h-4 w-4 place-items-center rounded-full bg-accent text-accent-on"
                >
                  <svg viewBox="0 0 24 24" width="9" height="9" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12l5 5 9-11" />
                  </svg>
                </span>
                Added{job.collection ? ` to ${job.collection}` : ""}{" "}
                <span className="font-serif italic text-accent">just now.</span>
                {job.imageTextStatus && <span className="text-muted">· {IMAGE_TEXT_LABELS[job.imageTextStatus]}</span>}
              </span>
            )}
          </div>
        </div>

        {/* Size + cancel */}
        <span className="hidden font-mono text-[12px] tabular-nums text-muted md:inline">
          {job.size}
        </span>

        {!isReady ? (
          <button
            type="button"
            aria-label="Cancel upload"
            onClick={() => onCancel(job.id)}
            className={cn(
              "inline-grid h-7 w-7 place-items-center rounded-md outline-none",
              "text-muted transition-colors duration-200",
              "hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40",
            )}
          >
            <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        ) : (
          <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent">
            new
          </span>
        )}
      </div>
    </motion.li>
  );
}

/* -------------------------------------------------------------------------- */
/* Grid card                                                                   */
/* -------------------------------------------------------------------------- */
export function FileCard({
  file,
  onOpen,
  selected,
  selectionActive,
  onToggleSelect,
}: {
  file: FileItem;
  onOpen: () => void;
  /** Selection wiring (multi-select). When `onToggleSelect` is set, the card is selectable. */
  selected?: boolean;
  selectionActive?: boolean;
  onToggleSelect?: () => void;
}) {
  const selectable = Boolean(onToggleSelect);
  const handleClick = () => {
    if (selectable && selectionActive) onToggleSelect!();
    else onOpen();
  };
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleClick();
        }
      }}
      className={cn(
        // w-full + h-full + a min-height so every card fills its grid column
        // and matches the tallest card in the row, footer pinned to the bottom.
        "group relative flex h-full w-full min-h-[170px] cursor-pointer flex-col gap-4 rounded-xl p-4 text-left outline-none",
        "border bg-surface",
        "transition-[border-color,background-color,transform] duration-200",
        "hover:-translate-y-[1px] hover:border-line-strong hover:bg-card/60",
        "focus-visible:ring-2 focus-visible:ring-accent/40",
        selected ? "border-accent-border bg-accent-subtle/25" : "border-line",
      )}
    >
      {selectable && (
        <div
          className={cn(
            "absolute left-2.5 top-2.5 z-10 transition-opacity duration-150",
            selected || selectionActive
              ? "opacity-100"
              : "opacity-0 group-hover:opacity-100",
          )}
        >
          <SelectCheck checked={Boolean(selected)} onToggle={onToggleSelect!} />
        </div>
      )}
      <div className="flex items-start justify-between gap-2">
        <FileTile kind={file.kind} size={38} thumbUrl={file.thumbUrl} />
        <div className="relative h-9 shrink-0">
          {/* Size shows by default; the ⋮ menu fades in on hover/focus in its place. */}
          <span className="absolute right-0 top-0.5 font-mono text-[12px] tabular-nums text-muted transition-opacity duration-150 group-hover:opacity-0 group-focus-within:opacity-0">
            {file.size}
          </span>
          <div className="absolute right-0 top-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
            <FileActionsMenu file={file} compact />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col">
        {/* break long, unspaced filenames so they never bleed past the card. */}
        <span className="line-clamp-2 font-mono text-[13.5px] leading-[1.45] text-heading [overflow-wrap:anywhere]">
          {file.name}
        </span>
        {file.collection && (
          <span className="mt-1.5 truncate font-body text-[12.5px] text-muted">
            {file.collection}
          </span>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-line/60 pt-3">
        <span className="font-mono text-[11.5px] tracking-tight text-muted">
          {file.opened}
        </span>
        {file.tags?.[0] && (
          <span className="rounded-full border border-line bg-card/70 px-2 py-0.5 font-mono text-[10.5px] tracking-tight text-fg">
            {file.tags[0]}
          </span>
        )}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Upload card for grid view                                                   */
/* -------------------------------------------------------------------------- */
function UploadCard({ job }: { job: UploadJob }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.32, ease: EASE }}
      className={cn(
        "relative flex flex-col gap-4 overflow-hidden rounded-xl p-4 text-left",
        "border border-accent-border bg-accent-subtle/40",
      )}
    >
      <div className="flex items-start justify-between">
        <FileTile kind={job.kind} size={38} />
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-accent">
          new
        </span>
      </div>

      <div className="flex flex-col">
        <span className="line-clamp-2 font-mono text-[13.5px] leading-[1.45] text-heading">
          {job.name}
        </span>
        {job.collection && (
          <span className="mt-1.5 font-body text-[12.5px] text-muted">
            {job.collection}
          </span>
        )}
      </div>

      <div className="mt-auto">
        {job.stage === "uploading" && (
          <>
            <div className="relative h-[3px] w-full overflow-hidden rounded-full bg-card">
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full bg-accent"
                animate={{ width: `${job.progress}%` }}
                transition={{ duration: 0.18, ease: EASE }}
              />
            </div>
            <p className="mt-2 font-mono text-[11.5px] tabular-nums text-muted">
              Uploading · {Math.round(job.progress)}%
            </p>
          </>
        )}
        {job.stage === "processing" && job.step && (
          <p className="font-mono text-[12px] tracking-tight text-accent">
            <span aria-hidden className="relative mr-1.5 inline-block h-1.5 w-1.5 align-middle">
              <span className="absolute inset-0 rounded-full bg-accent" />
              <span className="absolute inset-0 animate-ping rounded-full bg-accent/60" />
            </span>
            {PROCESSING_LABELS[job.step]}
          </p>
        )}
        {(job.stage === "paused" || job.stage === "error") && (
          <p className="text-xs text-fg/80">{job.message}</p>
        )}
        {job.stage === "ready" && (
          <p className="font-body text-[12.5px] text-fg">
            {job.imageTextStatus ? IMAGE_TEXT_LABELS[job.imageTextStatus] : (
              <>Added{" "}<span className="font-serif italic text-accent">just now.</span></>
            )}
          </p>
        )}
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* File browser                                                                */
/* -------------------------------------------------------------------------- */
export function FileBrowser({
  files = [],
  uploads = [],
  extraCollections = [],
  realCollections,
  onCancelUpload,
  onOpenFile,
  onDownloadFile,
  onOpenCollection,
  onSeeAllCollections,
}: {
  files?: FileItem[];
  uploads?: UploadJob[];
  extraCollections?: Collection[];
  /** Real auto-collections from `/api/collections`. When non-empty, replaces the mock COLLECTIONS list. */
  realCollections?: BackendCollectionSummary[];
  onCancelUpload?: (id: string) => void;
  /** Open the file-detail modal for a row/card. */
  onOpenFile?: (file: FileItem) => void;
  /** Trigger a direct download of a file. */
  onDownloadFile?: (file: FileItem) => void;
  /** Open a collection's detail view. Only fired for real (non-placeholder) collections. */
  onOpenCollection?: (collectionId: string) => void;
  /** Jump to the full Collections destination. */
  onSeeAllCollections?: () => void;
}) {
  const [view, setView] = useState<View>("list");
  const reduceMotion = useReducedMotion();

  const wrap: Variants = {
    hidden: {},
    visible: {
      transition: { staggerChildren: reduceMotion ? 0 : 0.04 },
    },
  };
  const item: Variants = {
    hidden: { opacity: 0, y: 6 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
  };

  // Sort uploads: still-active first (uploading, processing), then ready
  const sortedUploads = useMemo(() => {
    return [...uploads].sort((a, b) => {
      const aIsReady = a.stage === "ready";
      const bIsReady = b.stage === "ready";
      if (aIsReady !== bIsReady) return aIsReady ? 1 : -1;
      return b.addedAt - a.addedAt;
    });
  }, [uploads]);

  const baseFiles = view === "list" ? files.slice(0, 7) : files.slice(0, 8);
  const mergedCollections = useMemo(() => {
    // Always show all 8 known auto-categories so the section feels populated
    // even when most of them are empty. Real counts overlay the placeholders.
    // Non-empty ones float to the front, ordered by file count (desc).
    const realMap = new Map(
      (realCollections ?? [])
        .filter((c) => c.kind === "auto")
        .map((c) => [c.slug, c] as const),
    );
    const allEight: Collection[] = ALL_AUTO_SLUGS.map((known) => {
      const real = realMap.get(known.slug);
      if (real) return backendToUiCollection(real);
      return {
        id: `placeholder-${known.slug}`,
        slug: known.slug,
        name: known.name,
        fileCount: 0,
        size: "",
        updated: "no files yet",
        hint: COLLECTION_HINTS[known.slug] ?? "",
      };
    });
    allEight.sort((a, b) => {
      const aNonEmpty = a.fileCount > 0 ? 1 : 0;
      const bNonEmpty = b.fileCount > 0 ? 1 : 0;
      if (aNonEmpty !== bNonEmpty) return bNonEmpty - aNonEmpty;
      return b.fileCount - a.fileCount;
    });
    return [...extraCollections, ...allEight];
  }, [extraCollections, realCollections]);

  const handleCancel = onCancelUpload ?? (() => {});
  const openFile = onOpenFile ?? (() => {});
  const downloadFileItem = onDownloadFile ?? (() => {});
  const isEmpty = files.length === 0 && sortedUploads.length === 0;

  // Placeholder tiles (empty auto-categories we surface for completeness) have
  // synthetic ids and no backing row — only real collections are clickable.
  const canOpenCollection = (c: Collection) =>
    Boolean(onOpenCollection) && !c.id.startsWith("placeholder-");

  return (
    <section className="mt-20">
      <div className="flex items-end justify-between gap-6">
        <div>
          <p className="font-mono text-[11.5px] uppercase tracking-[0.2em] text-muted">
            Recent
          </p>
          <h2
            className={cn(
              "mt-2 font-heading font-semibold tracking-[-0.018em] text-heading",
              "text-[20px] md:text-[22px]",
            )}
          >
            From the past week, 
            <span className="font-serif font-normal italic text-accent">
              {"  "}roughly
            </span>
          </h2>
        </div>
        <ViewToggle view={view} onChange={setView} />
      </div>

      {isEmpty && (
        <div className="mt-6 flex flex-col items-center gap-3 rounded-xl border border-dashed border-line/80 px-6 py-14 text-center">
          <span
            aria-hidden
            className="grid h-12 w-12 place-items-center rounded-xl border border-line bg-card text-muted"
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 3v4a1 1 0 0 0 1 1h4" />
              <path d="M17 21H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7l5 5v11a2 2 0 0 1-2 2z" />
            </svg>
          </span>
          <p className="font-heading text-[17px] font-semibold tracking-[-0.012em] text-heading">
            Nothing here{" "}
            <span className="font-serif font-normal italic text-accent">yet.</span>
          </p>
          <p className="max-w-[340px] font-body text-[13.5px] leading-[1.55] text-muted">
            Upload your first file and Arkive will read it, sort it, and make it
            searchable — automatically.
          </p>
        </div>
      )}

      <AnimatePresence initial={false} mode="wait">
        {view === "list" ? (
          <motion.ul
            key="list"
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
            exit={reduceMotion ? undefined : { opacity: 0 }}
            variants={wrap}
            className="mt-6 flex flex-col"
          >
            <AnimatePresence initial={false}>
              {sortedUploads.map((job) => (
                <UploadInlineRow
                  key={job.id}
                  job={job}
                  onCancel={handleCancel}
                />
              ))}
            </AnimatePresence>

            {baseFiles.map((f) => (
              <motion.div key={f.id} variants={item}>
                <FileRow
                  file={f}
                  onOpen={() => openFile(f)}
                  onDownload={() => downloadFileItem(f)}
                />
              </motion.div>
            ))}
          </motion.ul>
        ) : (
          <motion.div
            key="grid"
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
            exit={reduceMotion ? undefined : { opacity: 0 }}
            variants={wrap}
            className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4"
          >
            <AnimatePresence initial={false}>
              {sortedUploads.map((job) => (
                <UploadCard key={job.id} job={job} />
              ))}
            </AnimatePresence>
            {baseFiles.map((f) => (
              <motion.div key={f.id} variants={item} className="h-full">
                <FileCard file={f} onOpen={() => openFile(f)} />
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Collections */}
      <div className="mt-24">
        <div className="flex items-end justify-between gap-6">
          <div>
            <p className="font-mono text-[11.5px] uppercase tracking-[0.2em] text-muted">
              Collections
            </p>
            <h2 className="mt-2 font-heading text-[20px] font-semibold tracking-[-0.018em] text-heading md:text-[22px]">
              Intelligently grouped,{" "}
              <span className="font-serif font-normal italic text-accent">
                without asking.
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onSeeAllCollections}
            className={cn(
              "font-body text-[13px] font-medium tracking-[-0.003em] text-muted outline-none",
              "transition-colors duration-200 hover:text-heading",
              "focus-visible:text-heading",
            )}
          >
            see all
            <span aria-hidden className="ml-1 text-muted">
              →
            </span>
          </button>
        </div>

        <motion.div
          initial={reduceMotion ? false : "hidden"}
          whileInView="visible"
          viewport={{ once: true, margin: "-10%" }}
          variants={wrap}
          className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          <AnimatePresence initial={false}>
            {mergedCollections.map((c) => {
              const clickable = canOpenCollection(c);
              return (
              <motion.button
                key={c.slug ?? c.id}
                type="button"
                layout
                variants={item}
                disabled={!clickable}
                onClick={clickable ? () => onOpenCollection!(c.id) : undefined}
                whileHover={reduceMotion || !clickable ? undefined : { y: -1 }}
                className={cn(
                  "group relative flex flex-col items-start rounded-xl p-4 text-left outline-none",
                  "border border-line bg-surface",
                  "transition-[border-color,background-color] duration-200",
                  "focus-visible:ring-2 focus-visible:ring-accent/40",
                  clickable
                    ? "cursor-pointer hover:border-line-strong hover:bg-card/60"
                    : "cursor-default opacity-80",
                )}
              >
                {/* Stacked dot icon */}
                <span aria-hidden className="relative h-6 w-6">
                  <span className="absolute inset-x-0 top-0 h-[5px] rounded-[2px] bg-accent/70" />
                  <span className="absolute inset-x-0.5 top-[8px] h-[5px] rounded-[2px] bg-accent/45" />
                  <span className="absolute inset-x-1 top-[16px] h-[5px] rounded-[2px] bg-accent/20" />
                </span>

                <span className="mt-4 font-heading text-[16px] font-semibold tracking-[-0.012em] text-heading">
                  {c.name}
                </span>
                <span className="mt-1 font-body text-[13px] text-muted">
                  {c.hint}
                </span>

                <div className="mt-5 flex w-full items-center justify-between border-t border-line/60 pt-3">
                  <span className="font-mono text-[11.5px] tabular-nums text-muted">
                    {c.fileCount} file{c.fileCount === 1 ? "" : "s"}
                    {c.size ? ` · ${c.size}` : ""}
                  </span>
                  <span suppressHydrationWarning className="font-mono text-[11.5px] text-muted">
                    {c.updated}
                  </span>
                </div>
              </motion.button>
              );
            })}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}

export default FileBrowser;
