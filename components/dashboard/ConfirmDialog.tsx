"use client";

import { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Spinner } from "./Spinner";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* ConfirmDialog — a single, premium confirm modal reused for every            */
/* destructive action (move to Trash, delete forever, bulk delete). Replaces   */
/* the scattered inline "Yes / No" confirms with one dialog that opens on the  */
/* screen, the way Drive / Dropbox / Proton do it.                             */
/* -------------------------------------------------------------------------- */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  tone = "danger",
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" = filled accent confirm; "default" = neutral confirm. */
  tone?: "danger" | "default";
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();

  // Body scroll-lock + Esc to close (mirrors CreateCollectionDialog).
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose, busy]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[90]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
            onClick={() => !busy && onClose()}
            className="absolute inset-0 bg-bg/70 backdrop-blur-md"
          />

          <div className="absolute inset-0 grid place-items-center px-4">
            <motion.div
              role="alertdialog"
              aria-modal="true"
              aria-label={title}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.99 }}
              transition={{ duration: 0.22, ease: EASE }}
              className={cn(
                "relative w-[92%] max-w-[420px] overflow-hidden rounded-2xl",
                "border border-line bg-surface",
                "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_7%,transparent)_inset,0_28px_60px_-22px_rgba(0,0,0,0.55),0_60px_120px_-30px_rgba(0,0,0,0.6)]",
              )}
            >
              <div className="px-6 pt-6">
                <h2 className="font-heading text-[19px] font-semibold tracking-[-0.018em] text-heading">
                  {title}
                </h2>
                {body && (
                  <p className="mt-2 font-body text-[14px] leading-[1.6] text-fg">
                    {body}
                  </p>
                )}
              </div>

              <div className="mt-6 flex items-center justify-end gap-1.5 border-t border-line/80 bg-bg/60 px-5 py-3.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  className={cn(
                    "inline-flex h-9 items-center rounded-full px-4 outline-none",
                    "font-body text-[13.5px] font-medium text-muted",
                    "transition-colors duration-200 hover:text-heading",
                    "focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-50",
                  )}
                >
                  {cancelLabel}
                </button>
                <button
                  type="button"
                  onClick={onConfirm}
                  disabled={busy}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full px-4 outline-none",
                    "font-body text-[13.5px] font-semibold",
                    "transition-[background-color,opacity] duration-200",
                    "focus-visible:ring-2 disabled:opacity-60",
                    tone === "danger"
                      ? "bg-accent text-accent-on shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_1px_2px_rgba(0,0,0,0.16)] hover:bg-accent-hover focus-visible:ring-accent/50"
                      : "border border-line bg-card text-heading hover:border-line-strong focus-visible:ring-accent/40",
                  )}
                >
                  {busy && <Spinner size={14} className="text-accent-on" />}
                  {busy ? "Working…" : confirmLabel}
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default ConfirmDialog;
