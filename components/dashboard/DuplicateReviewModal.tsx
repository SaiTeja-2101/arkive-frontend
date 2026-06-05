"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { apiFetch } from "@/lib/api";
import type {
  BackendSuggestion,
  DuplicateSuggestionPayload,
  HydratedFile,
} from "@/lib/api";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* Side-by-side duplicate review modal (Phase 7 headline UX).                  */
/*                                                                             */
/* Initial action row:                                                         */
/*   [ Delete <A> ]  [ Delete <B> ]                                           */
/*           [ Not duplicates ]   [ Keep both ]                               */
/*                                                                             */
/* Click "Delete X" → action row swaps inline to a "Really delete?" confirm.   */
/*                                                                             */
/* Resolutions:                                                                */
/*   - Delete one side       → DELETE /api/files/:id → PATCH .../resolve      */
/*   - Not duplicates / Keep → PATCH .../dismiss                              */
/* -------------------------------------------------------------------------- */

type Stage =
  | { kind: "idle" }
  | { kind: "confirm-delete"; side: "A" | "B" }
  | { kind: "busy" };

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  if (sameDay) return "today";
  const diff = today.getTime() - d.getTime();
  const days = Math.floor(diff / 86_400_000);
  if (days < 7) return `${days}d ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function DuplicateReviewModal({
  open,
  suggestion,
  onClose,
  onResolved,
}: {
  open: boolean;
  suggestion: BackendSuggestion | null;
  onClose: () => void;
  /** Called after a destructive or dismissive action so the shell can refetch. */
  onResolved: (deletedFileId?: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [stage, setStage] = useState<Stage>({ kind: "idle" });
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Reset action state whenever a new suggestion opens.
  useEffect(() => {
    if (open) {
      setStage({ kind: "idle" });
      setErrorMsg(null);
    }
  }, [open, suggestion?.id]);

  // Body scroll lock + Esc to close, only while open.
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && stage.kind !== "busy") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, stage.kind]);

  const isDup = suggestion?.kind === "duplicate";
  const payload = isDup
    ? (suggestion.payload as DuplicateSuggestionPayload)
    : null;
  const fileA = payload?.fileA ?? null;
  const fileB = payload?.fileB ?? null;
  const similarity = payload?.similarity ?? 0;

  const handleDelete = async (side: "A" | "B") => {
    if (!suggestion || !payload) return;
    const target = side === "A" ? fileA : fileB;
    if (!target) return;
    setStage({ kind: "busy" });
    setErrorMsg(null);
    try {
      await apiFetch(`/api/files/${target.id}`, { method: "DELETE" });
      await apiFetch(`/api/suggestions/${suggestion.id}/resolve`, {
        method: "PATCH",
      });
      onResolved(target.id);
      onClose();
    } catch (err) {
      console.error("[dup-modal] delete failed", err);
      setErrorMsg((err as Error).message ?? "Delete failed.");
      setStage({ kind: "idle" });
    }
  };

  const handleDismiss = async (reason: "not-duplicates" | "keep-both") => {
    if (!suggestion) return;
    setStage({ kind: "busy" });
    setErrorMsg(null);
    try {
      await apiFetch(`/api/suggestions/${suggestion.id}/dismiss`, {
        method: "PATCH",
      });
      onResolved();
      onClose();
    } catch (err) {
      console.error(`[dup-modal] dismiss (${reason}) failed`, err);
      setErrorMsg((err as Error).message ?? "Couldn't dismiss.");
      setStage({ kind: "idle" });
    }
  };

  return (
    <AnimatePresence>
      {open && isDup && (
        <div className="fixed inset-0 z-[80]">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: EASE }}
            onClick={() => {
              if (stage.kind !== "busy") onClose();
            }}
            className="absolute inset-0 bg-bg/65 backdrop-blur-md"
          />

          <div className="absolute inset-0 grid place-items-center px-4 py-8 overflow-y-auto">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Possible duplicates"
              initial={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 10, scale: 0.985 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, y: 6, scale: 0.99 }
              }
              transition={{ duration: 0.22, ease: EASE }}
              className={cn(
                "relative w-full max-w-[880px] overflow-hidden rounded-2xl",
                "border border-line bg-surface",
                "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_7%,transparent)_inset,0_28px_60px_-22px_rgba(0,0,0,0.55),0_60px_120px_-30px_rgba(0,0,0,0.6)]",
              )}
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-4 border-b border-line/70 px-7 py-5">
                <div>
                  <p className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
                    <SparkGlyph className="h-3 w-3 text-accent" />
                    Possible duplicates
                  </p>
                  <h2 className="mt-1.5 font-heading text-[20px] font-semibold tracking-[-0.018em] text-heading">
                    These two files look like the same{" "}
                    <span className="font-serif font-normal italic text-accent">
                      content.
                    </span>
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  disabled={stage.kind === "busy"}
                  className={cn(
                    "inline-grid h-8 w-8 place-items-center rounded-md outline-none",
                    "text-muted transition-colors duration-200",
                    "hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40",
                    stage.kind === "busy" && "opacity-50",
                  )}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="14"
                    height="14"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.7}
                    strokeLinecap="round"
                  >
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {/* Side-by-side */}
              <div className="grid grid-cols-1 gap-4 px-7 py-6 sm:grid-cols-[1fr_auto_1fr] sm:items-stretch sm:gap-5">
                <FileCard file={fileA} />
                <SimilarityChip similarity={similarity} />
                <FileCard file={fileB} />
              </div>

              {/* Actions */}
              <div className="border-t border-line/70 bg-bg/40 px-7 py-5">
                {errorMsg && (
                  <p className="mb-3 font-mono text-[11.5px] text-accent">
                    {errorMsg}
                  </p>
                )}

                {stage.kind === "confirm-delete" ? (
                  <ConfirmDeleteRow
                    fileName={
                      (stage.side === "A" ? fileA?.name : fileB?.name) ??
                      "this file"
                    }
                    onConfirm={() => handleDelete(stage.side)}
                    onCancel={() => setStage({ kind: "idle" })}
                  />
                ) : (
                  <InitialActions
                    fileA={fileA}
                    fileB={fileB}
                    disabled={stage.kind === "busy"}
                    onDelete={(side) =>
                      setStage({ kind: "confirm-delete", side })
                    }
                    onNotDuplicates={() => handleDismiss("not-duplicates")}
                    onKeepBoth={() => handleDismiss("keep-both")}
                  />
                )}
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */

function FileCard({ file }: { file: HydratedFile | null }) {
  if (!file) {
    return (
      <div
        className={cn(
          "flex flex-col rounded-xl border border-line/70 bg-card/40 p-5",
          "items-center justify-center text-center",
        )}
      >
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
          File missing
        </p>
        <p className="mt-2 font-body text-[13px] text-muted">
          This file was already deleted.
        </p>
      </div>
    );
  }

  const ext = file.name.split(".").pop()?.toUpperCase().slice(0, 4) ?? "FILE";

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col rounded-xl border border-line/70 bg-card/40 p-4",
        "transition-colors duration-200 hover:border-accent-border",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-md border border-line bg-card",
            "font-mono text-[10.5px] font-medium tracking-tight text-fg",
          )}
        >
          {ext}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-[14.5px] font-semibold tracking-[-0.008em] text-heading">
            {file.name}
          </p>
          <p className="mt-0.5 font-mono text-[11.5px] tabular-nums text-muted">
            {formatSize(file.size)} · {formatDate(file.createdAt)}
          </p>
          {file.collection && (
            <span
              className={cn(
                "mt-2 inline-flex items-center rounded-[4px] border border-accent-border bg-accent-subtle px-1.5 py-[1px]",
                "font-mono text-[10.5px] tracking-tight text-accent",
              )}
            >
              {file.collection.name}
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-line/60 bg-bg/50 px-3 py-2.5">
        {file.preview ? (
          <p className="line-clamp-4 font-body text-[12.5px] leading-[1.55] text-muted">
            {file.preview}
          </p>
        ) : (
          <p className="font-body text-[12.5px] italic leading-[1.55] text-muted/80">
            (no text preview)
          </p>
        )}
      </div>
    </div>
  );
}

function SimilarityChip({ similarity }: { similarity: number }) {
  const pct = Math.round(similarity * 100);
  return (
    <div className="grid place-items-center">
      <div
        className={cn(
          "inline-flex flex-col items-center gap-1 rounded-full border border-accent-border bg-accent-subtle px-4 py-3",
        )}
      >
        <SparkGlyph className="h-3.5 w-3.5 text-accent" />
        <span className="font-mono text-[17px] font-semibold tabular-nums tracking-tight text-accent">
          {pct}%
        </span>
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-accent/70">
          similar
        </span>
      </div>
    </div>
  );
}

function InitialActions({
  fileA,
  fileB,
  disabled,
  onDelete,
  onNotDuplicates,
  onKeepBoth,
}: {
  fileA: HydratedFile | null;
  fileB: HydratedFile | null;
  disabled: boolean;
  onDelete: (side: "A" | "B") => void;
  onNotDuplicates: () => void;
  onKeepBoth: () => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <DangerButton
          disabled={disabled || !fileA}
          onClick={() => onDelete("A")}
          label={fileA ? `Delete ${truncate(fileA.name, 24)}` : "Delete left"}
        />
        <DangerButton
          disabled={disabled || !fileB}
          onClick={() => onDelete("B")}
          label={fileB ? `Delete ${truncate(fileB.name, 24)}` : "Delete right"}
        />
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
        <GhostButton
          disabled={disabled}
          onClick={onNotDuplicates}
          label="Not duplicates"
        />
        <GhostButton
          disabled={disabled}
          onClick={onKeepBoth}
          label="Keep both"
        />
      </div>
    </div>
  );
}

function ConfirmDeleteRow({
  fileName,
  onConfirm,
  onCancel,
}: {
  fileName: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="font-body text-[14px] tracking-[-0.005em] text-heading">
        Really delete{" "}
        <span className="font-mono text-[13px] text-accent">
          {truncate(fileName, 48)}
        </span>
        ?
      </p>
      <div className="flex gap-2">
        <GhostButton onClick={onCancel} label="Cancel" />
        <button
          type="button"
          onClick={onConfirm}
          className={cn(
            "inline-flex h-9 items-center rounded-full px-4 outline-none",
            "bg-accent font-body text-[13.5px] font-medium text-accent-on",
            "transition-colors duration-200 hover:bg-accent-hover",
            "focus-visible:ring-2 focus-visible:ring-accent/50",
          )}
        >
          Yes, delete
        </button>
      </div>
    </div>
  );
}

function DangerButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-9 flex-1 items-center justify-center rounded-full px-4 outline-none",
        "border border-line bg-card/60 font-body text-[13.5px] tracking-[-0.005em] text-heading",
        "transition-[border-color,background-color] duration-200",
        "hover:border-accent-border hover:bg-card hover:text-accent",
        "focus-visible:ring-2 focus-visible:ring-accent/40",
        "disabled:cursor-not-allowed disabled:opacity-50",
      )}
    >
      {label}
    </button>
  );
}

function GhostButton({
  label,
  onClick,
  disabled,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "inline-flex h-9 items-center rounded-full px-4 outline-none",
        "font-body text-[13px] tracking-[-0.005em] text-muted",
        "transition-colors duration-150 hover:text-heading",
        "focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:text-heading",
        "disabled:cursor-not-allowed disabled:opacity-50",
      )}
    >
      {label}
    </button>
  );
}

function SparkGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M12 3 L13.05 10.95 L21 12 L13.05 13.05 L12 21 L10.95 13.05 L3 12 L10.95 10.95 Z" />
      <circle cx="12" cy="12" r="0.85" fill="currentColor" stroke="none" />
    </svg>
  );
}

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}
