"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const EASE = [0.25, 0.1, 0.25, 1] as const;

const SUGGESTIONS = [
  "Internship Prep",
  "Semester 5",
  "Invoices",
  "Thesis",
  "Design Inspiration",
] as const;

export function CreateCollectionDialog({
  open,
  onClose,
  onCreate,
  subfolder = false,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (name: string) => void;
  /** When true, the dialog is creating a nested folder, not a top-level collection. */
  subfolder?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const [name, setName] = useState("");

  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => setName(""), 220);
      return () => window.clearTimeout(t);
    }
  }, [open]);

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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate(trimmed);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
            onClick={onClose}
            className="absolute inset-0 bg-bg/70 backdrop-blur-md"
          />

          <div className="absolute inset-0 grid place-items-center px-4">
            <motion.form
              onSubmit={handleSubmit}
              role="dialog"
              aria-modal="true"
              aria-label="Create collection"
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
                  {subfolder ? "New folder" : "New collection"}
                </p>
                <h2 className="mt-2 font-heading text-[20px] font-semibold tracking-[-0.018em] text-heading">
                  {subfolder ? "Name your folder" : "Name your collection"}
                </h2>
                <p className="mt-1.5 font-body text-[13.5px] text-muted">
                  {subfolder
                    ? "It'll live inside the folder you're in. You can rename or move it anytime."
                    : "A place to group files by hand — you can rename or delete it anytime."}
                </p>
              </div>

              <div className="px-6 pt-5">
                <label className="block">
                  <span className="sr-only">Collection name</span>
                  <input
                    autoFocus
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Internship Prep"
                    className={cn(
                      "h-11 w-full rounded-lg px-3.5 outline-none",
                      "border border-line bg-card/60 text-heading",
                      "font-body text-[15px] tracking-[-0.005em] placeholder:text-muted",
                      "transition-[border-color,background-color] duration-200",
                      "focus:border-accent-border focus:bg-card",
                    )}
                  />
                </label>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
                    Try
                  </span>
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setName(s)}
                      className={cn(
                        "inline-flex items-center rounded-full border border-line px-2 py-0.5 outline-none",
                        "font-body text-[12px] tracking-[-0.003em] text-muted",
                        "transition-colors duration-150 hover:border-accent-border hover:text-accent",
                        "focus-visible:ring-2 focus-visible:ring-accent/40",
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-end gap-1.5 border-t border-line/80 bg-bg/60 px-5 py-3.5">
                <button
                  type="button"
                  onClick={onClose}
                  className={cn(
                    "inline-flex h-9 items-center rounded-full px-3.5 outline-none",
                    "font-body text-[13px] font-medium text-muted",
                    "transition-colors duration-200 hover:text-heading",
                    "focus-visible:ring-2 focus-visible:ring-accent/40",
                  )}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!name.trim()}
                  className={cn(
                    "inline-flex h-9 items-center rounded-full bg-accent px-4 outline-none",
                    "font-body text-[13px] font-medium text-accent-on",
                    "shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_1px_2px_rgba(0,0,0,0.16)]",
                    "transition-[background-color,opacity] duration-200 hover:bg-accent-hover",
                    "focus-visible:ring-2 focus-visible:ring-accent/50",
                    "disabled:opacity-50",
                  )}
                >
                  {subfolder ? "Create folder" : "Create collection"}
                </button>
              </div>
            </motion.form>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default CreateCollectionDialog;
