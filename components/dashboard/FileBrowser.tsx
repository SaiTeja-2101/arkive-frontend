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
  COLLECTIONS,
  PROCESSING_LABELS,
  type Collection,
  type FileItem,
  type FileKind,
  type UploadJob,
} from "./data";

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

function FileTile({ kind, size = 40 }: { kind: FileKind; size?: number }) {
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
const ROW_ACTIONS = [
  { k: "open", label: "Open", d: "M5 12h14M13 6l6 6-6 6" },
  {
    k: "share",
    label: "Share",
    d: "M4 12v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6 M16 6l-4-4-4 4 M12 2v14",
  },
  { k: "more", label: "More", d: "M5 12h.01M12 12h.01M19 12h.01" },
] as const;

function HoverActions() {
  return (
    <div
      className={cn(
        "ml-2 hidden shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-200",
        "group-hover:opacity-100 group-focus-within:opacity-100 md:inline-flex",
      )}
    >
      {ROW_ACTIONS.map((a) => (
        <button
          key={a.k}
          type="button"
          aria-label={a.label}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "inline-grid h-7 w-7 place-items-center rounded-md outline-none",
            "text-muted transition-colors duration-200",
            "hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40",
          )}
        >
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={a.d} />
          </svg>
        </button>
      ))}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Static file row                                                             */
/* -------------------------------------------------------------------------- */
function FileRow({ file }: { file: FileItem }) {
  return (
    <li className="group">
      <div
        role="button"
        tabIndex={0}
        aria-label={`Open ${file.name}`}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            (e.currentTarget as HTMLElement).click();
          }
        }}
        className={cn(
          "flex w-full cursor-pointer items-center gap-4 rounded-lg px-2.5 py-3 text-left outline-none",
          "transition-colors duration-200",
          "hover:bg-card focus-visible:bg-card focus-visible:ring-2 focus-visible:ring-accent/40",
        )}
      >
        <FileTile kind={file.kind} />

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

        <HoverActions />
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
                    animate={{ width: `${Math.max(2, job.progress)}%` }}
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

            {isReady && (
              <span className="inline-flex items-center gap-1.5 font-body text-[12.5px] text-fg">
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
function FileCard({ file }: { file: FileItem }) {
  return (
    <button
      type="button"
      className={cn(
        "group relative flex flex-col gap-4 rounded-xl p-4 text-left outline-none",
        "border border-line bg-surface",
        "transition-[border-color,background-color,transform] duration-200",
        "hover:-translate-y-[1px] hover:border-line-strong hover:bg-card/60",
        "focus-visible:ring-2 focus-visible:ring-accent/40",
      )}
    >
      <div className="flex items-start justify-between">
        <FileTile kind={file.kind} size={38} />
        <span className="font-mono text-[12px] tabular-nums text-muted">
          {file.size}
        </span>
      </div>

      <div className="flex flex-col">
        <span className="line-clamp-2 font-mono text-[13.5px] leading-[1.45] text-heading">
          {file.name}
        </span>
        {file.collection && (
          <span className="mt-1.5 font-body text-[12.5px] text-muted">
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
    </button>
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
                animate={{ width: `${Math.max(2, job.progress)}%` }}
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
        {job.stage === "ready" && (
          <p className="font-body text-[12.5px] text-fg">
            Added{" "}
            <span className="font-serif italic text-accent">just now.</span>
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
  onCancelUpload,
}: {
  files?: FileItem[];
  uploads?: UploadJob[];
  extraCollections?: Collection[];
  onCancelUpload?: (id: string) => void;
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
  const mergedCollections = useMemo(
    () => [...extraCollections, ...COLLECTIONS],
    [extraCollections],
  );

  const handleCancel = onCancelUpload ?? (() => {});

  return (
    <section className="mt-20">
      <div className="flex items-end justify-between gap-6">
        <div>
          <p className="font-mono text-[11.5px] uppercase tracking-[0.2em] text-muted">
            Recently opened
          </p>
          <h2
            className={cn(
              "mt-2 font-heading font-semibold tracking-[-0.018em] text-heading",
              "text-[20px] md:text-[22px]",
            )}
          >
            From the past week,{" "}
            <span className="font-serif font-normal italic text-accent">
              roughly.
            </span>
          </h2>
        </div>
        <ViewToggle view={view} onChange={setView} />
      </div>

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
                <FileRow file={f} />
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
              <motion.div key={f.id} variants={item}>
                <FileCard file={f} />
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
            {mergedCollections.map((c) => (
              <motion.button
                key={c.id}
                type="button"
                layout
                variants={item}
                whileHover={reduceMotion ? undefined : { y: -1 }}
                className={cn(
                  "group relative flex flex-col items-start rounded-xl p-4 text-left outline-none",
                  "border border-line bg-surface",
                  "transition-[border-color,background-color] duration-200",
                  "hover:border-line-strong hover:bg-card/60",
                  "focus-visible:ring-2 focus-visible:ring-accent/40",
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
                    {c.fileCount} files · {c.size}
                  </span>
                  <span className="font-mono text-[11.5px] text-muted">
                    {c.updated}
                  </span>
                </div>
              </motion.button>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>
    </section>
  );
}

export default FileBrowser;
