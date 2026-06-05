"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Spinner } from "./Spinner";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* RenameDialog — rename a file's display name. Same modal shell as            */
/* CreateCollectionDialog, pre-filled with the current name (select-all on     */
/* focus, with any extension left selected so a quick retype replaces it).     */
/* -------------------------------------------------------------------------- */
export function RenameDialog({
  open,
  currentName,
  busy = false,
  onSave,
  onClose,
}: {
  open: boolean;
  currentName: string;
  busy?: boolean;
  onSave: (name: string) => void;
  onClose: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const [name, setName] = useState(currentName);
  const inputRef = useRef<HTMLInputElement>(null);

  // Re-seed the field each time the dialog opens for a (possibly new) file.
  useEffect(() => {
    if (open) setName(currentName);
  }, [open, currentName]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    document.addEventListener("keydown", onKey);
    // Select the base name (sans extension) so renaming is a single keystroke.
    const t = window.setTimeout(() => {
      const el = inputRef.current;
      if (!el) return;
      el.focus();
      const dot = el.value.lastIndexOf(".");
      if (dot > 0) el.setSelectionRange(0, dot);
      else el.select();
    }, 40);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
    };
  }, [open, onClose, busy]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || trimmed === currentName || busy) return;
    onSave(trimmed);
  };

  const unchanged = name.trim() === currentName;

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
            <motion.form
              onSubmit={handleSubmit}
              role="dialog"
              aria-modal="true"
              aria-label="Rename file"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.99 }}
              transition={{ duration: 0.22, ease: EASE }}
              className={cn(
                "relative w-[92%] max-w-[440px] overflow-hidden rounded-2xl",
                "border border-line bg-surface",
                "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_7%,transparent)_inset,0_28px_60px_-22px_rgba(0,0,0,0.55),0_60px_120px_-30px_rgba(0,0,0,0.6)]",
              )}
            >
              <div className="px-6 pt-6">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
                  Rename
                </p>
                <h2 className="mt-2 font-heading text-[20px] font-semibold tracking-[-0.018em] text-heading">
                  Rename this file
                </h2>
              </div>

              <div className="px-6 pt-5">
                <label className="block">
                  <span className="sr-only">File name</span>
                  <input
                    ref={inputRef}
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className={cn(
                      "h-11 w-full rounded-lg px-3.5 outline-none",
                      "border border-line bg-card/60 text-heading",
                      "font-mono text-[14px] tracking-[-0.005em] placeholder:text-muted",
                      "transition-[border-color,background-color] duration-200",
                      "focus:border-accent-border focus:bg-card",
                    )}
                  />
                </label>
              </div>

              <div className="mt-6 flex items-center justify-end gap-1.5 border-t border-line/80 bg-bg/60 px-5 py-3.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  className={cn(
                    "inline-flex h-9 items-center rounded-full px-3.5 outline-none",
                    "font-body text-[13px] font-medium text-muted",
                    "transition-colors duration-200 hover:text-heading",
                    "focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-50",
                  )}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!name.trim() || unchanged || busy}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-4 outline-none",
                    "font-body text-[13px] font-semibold text-accent-on",
                    "shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_1px_2px_rgba(0,0,0,0.16)]",
                    "transition-[background-color,opacity] duration-200 hover:bg-accent-hover",
                    "focus-visible:ring-2 focus-visible:ring-accent/50 disabled:opacity-50",
                  )}
                >
                  {busy && <Spinner size={14} className="text-accent-on" />}
                  {busy ? "Saving…" : "Save"}
                </button>
              </div>
            </motion.form>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default RenameDialog;
