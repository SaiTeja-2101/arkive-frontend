"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  IMAGE_TEXT_LABELS,
  PROCESSING_LABELS,
  type FileKind,
  type UploadJob,
  type ProcessingStep,
} from "./data";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* File kind tile (matches FileBrowser style)                                  */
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

function KindTile({ kind }: { kind: FileKind }) {
  return (
    <span
      aria-hidden
      className={cn(
        "grid h-9 w-9 shrink-0 place-items-center rounded-md border border-line bg-card",
        "font-mono text-[11px] font-medium tracking-tight",
        KIND_TONE[kind],
      )}
    >
      {kind}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Processing badge — ambient cycling status                                   */
/* -------------------------------------------------------------------------- */
function ProcessingBadge({ step }: { step: ProcessingStep }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        aria-hidden
        className="relative h-1.5 w-1.5"
      >
        <span className="absolute inset-0 rounded-full bg-accent" />
        <span className="absolute inset-0 animate-ping rounded-full bg-accent/60" />
      </span>
      <span className="font-mono text-[11.5px] tracking-tight text-accent">
        {PROCESSING_LABELS[step]}
      </span>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Single upload row                                                           */
/* -------------------------------------------------------------------------- */
function UploadRow({ job, onCancel, onRetry, onReplace }: {
  job: UploadJob;
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  onReplace: (id: string, file: File) => void;
}) {
  const reduceMotion = useReducedMotion();
  const isReady = job.stage === "ready";
  const isUploading = job.stage === "uploading";
  const isProcessing = job.stage === "processing";
  const needsAttention = job.stage === "error" || job.stage === "paused";
  const replacementInput = useRef<HTMLInputElement>(null);
  const percent = Math.floor(Math.max(0, Math.min(100, job.progress)));
  const readyLabel = job.imageTextStatus ? IMAGE_TEXT_LABELS[job.imageTextStatus]
    : job.searchIndex === "filename" ? "Searchable by filename"
    : job.searchIndex === "keyword" ? "Searchable by keyword"
    : job.searchIndex === "semantic" ? "Semantic index ready" : "Ready";

  return (
    <motion.li
      initial={reduceMotion ? false : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
      transition={{ duration: 0.32, ease: EASE }}
      layout
      className="group relative flex items-center gap-3.5 rounded-lg px-2 py-2.5 transition-colors duration-200 hover:bg-card/55"
    >
      <KindTile kind={job.kind} />

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <span className="truncate font-mono text-[13.5px] tracking-[-0.002em] text-heading">
            {job.name}
          </span>
          <span className="shrink-0 font-mono text-[11.5px] tabular-nums text-muted">
            {job.size}
          </span>
        </div>

        {/* Status line */}
        <div className="mt-1.5 flex items-center gap-2.5">
          {isUploading && (
            <>
              <div
                role="progressbar"
                aria-label={`Uploading ${job.name}`}
                aria-valuenow={percent}
                className="h-[3px] flex-1 overflow-hidden rounded-full bg-card"
              >
                <div className="h-full rounded-full bg-accent" style={{ width: `${percent}%` }} />
              </div>
              <span aria-hidden="true" className="shrink-0 font-mono text-[11.5px] tabular-nums text-fg">
                {percent}%
              </span>
            </>
          )}
          {isProcessing && job.step && (
            <ProcessingBadge step={job.step} />
          )}
          {isReady && (
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="grid h-4 w-4 place-items-center rounded-full bg-accent text-accent-on"
              >
                <svg viewBox="0 0 24 24" width="9" height="9" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 12l5 5 9-11" />
                </svg>
              </span>
              <span className="font-body text-[12.5px] text-fg">
                {readyLabel}
              </span>
            </span>
          )}
          {needsAttention && <span className="text-xs text-fg/80" role="status">{job.message}</span>}
        </div>
      </div>

      {/* Right control */}
      {needsAttention && job.retryable !== false && (
        <>
          {job.needsFile && (
            <input ref={replacementInput} type="file" hidden onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) onReplace(job.id, file);
              event.currentTarget.value = "";
            }} />
          )}
          <button type="button"
            onClick={() => job.needsFile ? replacementInput.current?.click() : onRetry(job.id)}
            className="shrink-0 rounded-md border border-line px-2 py-1.5 text-xs font-medium text-accent hover:bg-card focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            {job.needsFile ? "Choose file" : job.stage === "paused" ? "Resume upload" : "Retry"}
          </button>
        </>
      )}
      {!isReady ? (
        <button
          type="button"
          onClick={() => onCancel(job.id)}
          aria-label={isUploading ? "Cancel upload" : "Dismiss upload status"}
          className={cn(
            "inline-grid h-7 w-7 place-items-center rounded-md outline-none",
            "text-muted transition-[opacity,color,background-color] duration-200 sm:opacity-0",
            "group-hover:opacity-100 hover:bg-card hover:text-heading",
            "focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-accent/40",
          )}
        >
          <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      ) : (
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
          done
        </span>
      )}
    </motion.li>
  );
}

/* -------------------------------------------------------------------------- */
/* Upload sheet                                                                */
/* -------------------------------------------------------------------------- */
export function UploadSheet({
  open,
  uploads,
  onClose,
  onFiles,
  onCancel,
  onRetry,
  onReplace,
  onClearCompleted,
}: {
  open: boolean;
  uploads: UploadJob[];
  onClose: () => void;
  onFiles: (files: File[]) => void;
  onCancel: (id: string) => void;
  onRetry: (id: string) => void;
  onReplace: (id: string, file: File) => void;
  onClearCompleted: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const filesInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const dragDepthRef = useRef(0);
  const [dragging, setDragging] = useState(false);

  // Lock body scroll
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Esc to close
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const handlePicked = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const list = e.target.files;
      if (!list) return;
      const arr = Array.from(list);
      if (arr.length > 0) onFiles(arr);
      e.target.value = ""; // allow re-picking same file
    },
    [onFiles],
  );

  const handleDragEnter = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    if (e.dataTransfer.types.includes("Files")) setDragging(true);
  };
  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current -= 1;
    if (dragDepthRef.current <= 0) {
      dragDepthRef.current = 0;
      setDragging(false);
    }
  };
  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "copy";
  };
  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setDragging(false);
    const list = e.dataTransfer?.files;
    if (!list) return;
    const arr = Array.from(list);
    if (arr.length > 0) onFiles(arr);
  };

  const totals = useMemo(() => {
    const total = uploads.length;
    const ready = uploads.filter((u) => u.stage === "ready").length;
    const totalBytes = uploads.reduce((acc, u) => acc + u.bytes, 0);
    return { total, ready, totalBytes };
  }, [uploads]);

  const titleId = "upload-sheet-title";

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70]">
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

          {/* Centered panel */}
          <div className="absolute inset-0 grid place-items-center px-4 pb-6 pt-[10vh]">
            <motion.div
              key="panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6, scale: 0.99 }}
              transition={{ duration: 0.26, ease: EASE }}
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              className={cn(
                "relative flex max-h-[78vh] w-[92%] max-w-[640px] flex-col overflow-hidden rounded-2xl",
                "border bg-surface",
                "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_7%,transparent)_inset,0_28px_60px_-22px_rgba(0,0,0,0.55),0_60px_120px_-30px_rgba(0,0,0,0.6)]",
                "transition-[border-color,box-shadow] duration-200",
                dragging ? "border-accent-border" : "border-line",
              )}
            >
              {/* Drag overlay */}
              <AnimatePresence>
                {dragging && (
                  <motion.div
                    key="drag-overlay"
                    aria-hidden
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.16, ease: EASE }}
                    className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-accent-subtle/80 backdrop-blur-[2px]"
                  >
                    <div className="text-center">
                      <p className="font-heading text-[22px] font-semibold tracking-[-0.02em] text-heading">
                        Drop to upload
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Hidden file inputs */}
              <input
                ref={filesInputRef}
                type="file"
                multiple
                onChange={handlePicked}
                className="sr-only"
                aria-hidden
                tabIndex={-1}
              />
              <input
                ref={folderInputRef}
                type="file"
                multiple
                onChange={handlePicked}
                className="sr-only"
                aria-hidden
                tabIndex={-1}
                // Folder upload — non-standard attributes, suppressed via TS-safe spread.
                {...({
                  webkitdirectory: "",
                  directory: "",
                  mozdirectory: "",
                } as Record<string, string>)}
              />

              {/* Header */}
              <div className="flex items-start justify-between gap-4 border-b border-line/80 px-6 py-5">
                <div>
                  <h2
                    id={titleId}
                    className="font-heading text-[19px] font-semibold tracking-[-0.018em] text-heading"
                  >
                    Upload to Arkive
                  </h2>
                  <p className="mt-1 font-body text-[13.5px] text-muted">
                    Drop files here or choose files or a folder below.
                  </p>
                  <Link href="/dashboard/review-uploads" onClick={onClose} className="mt-3 inline-flex items-center gap-1.5 rounded text-xs font-medium text-accent underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-accent">
                    Review uploads <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className={cn(
                    "inline-grid h-8 w-8 place-items-center rounded-md outline-none",
                    "text-muted transition-colors duration-200",
                    "hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40",
                  )}
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-4 py-3">
                {uploads.length === 0 ? (
                  <EmptyState
                    onPickFiles={() => filesInputRef.current?.click()}
                    onPickFolder={() => folderInputRef.current?.click()}
                  />
                ) : (
                  <ul className="flex flex-col">
                    <AnimatePresence initial={false}>
                      {uploads.map((job) => (
                        <UploadRow key={job.id} job={job} onCancel={onCancel} onRetry={onRetry} onReplace={onReplace} />
                      ))}
                    </AnimatePresence>
                  </ul>
                )}
              </div>

              {/* Footer */}
              <div className="flex items-center justify-between gap-3 border-t border-line/80 bg-bg/60 px-5 py-3.5">
                <p className="font-mono text-[11.5px] tracking-tight text-muted">
                  {totals.total > 0 ? (
                    <>
                      <span className="text-fg">
                        {totals.ready}/{totals.total}
                      </span>{" "}
                      ready
                    </>
                  ) : (
                    <>Up to 50 MB per file</>
                  )}
                </p>

                <div className="flex items-center gap-1.5">
                  {totals.ready > 0 && (
                    <button
                      type="button"
                      onClick={onClearCompleted}
                      className={cn(
                        "inline-flex h-8 items-center rounded-full px-3 outline-none",
                        "font-body text-[12.5px] font-medium text-muted",
                        "transition-colors duration-200 hover:text-heading",
                        "focus-visible:ring-2 focus-visible:ring-accent/40",
                      )}
                    >
                      Clear done
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => folderInputRef.current?.click()}
                    className={cn(
                      "inline-flex h-8 items-center rounded-full px-3 outline-none",
                      "border border-line bg-card/60",
                      "font-body text-[12.5px] font-medium text-fg",
                      "transition-colors duration-200 hover:border-line-strong hover:bg-card",
                      "focus-visible:ring-2 focus-visible:ring-accent/40",
                    )}
                  >
                    Browse folder
                  </button>
                  <button
                    type="button"
                    onClick={() => filesInputRef.current?.click()}
                    className={cn(
                      "inline-flex h-8 items-center rounded-full bg-accent px-3.5 outline-none",
                      "font-body text-[12.5px] font-medium text-accent-on",
                      "shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_1px_2px_rgba(0,0,0,0.16)]",
                      "transition-colors duration-200 hover:bg-accent-hover",
                      "focus-visible:ring-2 focus-visible:ring-accent/50",
                    )}
                  >
                    Browse files
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/* Empty state — readable, no giant dashed box                                 */
/* -------------------------------------------------------------------------- */
function EmptyState({
  onPickFiles,
  onPickFolder,
}: {
  onPickFiles: () => void;
  onPickFolder: () => void;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {/* Stacked-document glyph */}
      <span aria-hidden className="relative h-14 w-14">
        <span className="absolute inset-x-2 top-1 h-12 rounded-md border border-line bg-card/60" />
        <span className="absolute inset-x-1 top-2.5 h-12 rounded-md border border-line bg-card/85" />
        <span className="absolute inset-0 top-4 grid place-items-center rounded-md border border-line bg-surface text-muted shadow-[0_1px_0_rgba(255,255,255,0.04)_inset,0_4px_12px_-6px_rgba(0,0,0,0.4)]">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4M7 9l5-5 5 5" />
          </svg>
        </span>
      </span>

      <p className="mt-7 font-heading text-[17px] font-semibold tracking-[-0.012em] text-heading">
        Drop files anywhere on this panel
      </p>

      <div className="mt-6 inline-flex items-center gap-2">
        <button
          type="button"
          onClick={onPickFiles}
          className={cn(
            "inline-flex h-9 items-center rounded-full bg-accent px-4 outline-none",
            "font-body text-[13.5px] font-medium text-accent-on",
            "shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_1px_2px_rgba(0,0,0,0.16)]",
            "transition-colors duration-200 hover:bg-accent-hover",
            "focus-visible:ring-2 focus-visible:ring-accent/50",
          )}
        >
          Choose files
        </button>
        <button
          type="button"
          onClick={onPickFolder}
          className={cn(
            "inline-flex h-9 items-center rounded-full px-3.5 outline-none",
            "border border-line bg-card/50",
            "font-body text-[13.5px] font-medium text-fg",
            "transition-colors duration-200 hover:border-line-strong hover:bg-card",
            "focus-visible:ring-2 focus-visible:ring-accent/40",
          )}
        >
          Choose folder
        </button>
      </div>
    </div>
  );
}

export default UploadSheet;
