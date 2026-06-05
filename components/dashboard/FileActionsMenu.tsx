"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useDashboard } from "./DashboardChrome";
import type { FileItem } from "./data";

const EASE = [0.25, 0.1, 0.25, 1] as const;

type MenuAction = {
  k: string;
  label: string;
  d: string;
  fn: () => void;
  danger?: boolean;
};

/* -------------------------------------------------------------------------- */
/* FileActionsMenu — the per-file "⋮" kebab (Dropbox/Drive style).             */
/*                                                                             */
/* Consumes useDashboard() directly so any file surface only needs to pass the */
/* file. Open / Download / Copy link / Rename / Delete all route through the   */
/* shared dashboard actions + global dialogs, so behaviour is identical        */
/* everywhere it appears.                                                       */
/* -------------------------------------------------------------------------- */
export function FileActionsMenu({
  file,
  className,
  /** When true the trigger sits flush in a card corner (smaller hit target). */
  compact = false,
}: {
  file: FileItem;
  className?: string;
  compact?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const d = useDashboard();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const run = (fn: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    setOpen(false);
    fn();
  };

  const primary: MenuAction[] = [
    { k: "open", label: "Open", d: "M5 12h14M13 6l6 6-6 6", fn: () => d.openFile(file) },
    {
      k: "download",
      label: "Download",
      d: "M12 4v10m0 0l-4-4m4 4l4-4M5 20h14",
      fn: () => d.downloadFile(file),
    },
    {
      k: "share",
      label: "Copy link",
      d: "M9 15l6-6M10.5 6.5l1.2-1.2a3.5 3.5 0 0 1 5 5l-1.2 1.2M13.5 17.5l-1.2 1.2a3.5 3.5 0 0 1-5-5l1.2-1.2",
      fn: () => d.openShare(file),
    },
    {
      k: "rename",
      label: "Rename",
      d: "M4 20h4l10-10a2 2 0 0 0-2.8-2.8L5.2 17.2 4 20z",
      fn: () => d.openRename(file),
    },
  ];

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className={cn(
          "inline-grid place-items-center rounded-lg outline-none",
          "border border-transparent text-muted transition-colors duration-200",
          "hover:border-line hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40",
          compact ? "h-8 w-8" : "h-9 w-9",
          open && "border-line bg-card text-heading",
        )}
      >
        <svg viewBox="0 0 24 24" width={compact ? 17 : 18} height={compact ? 17 : 18} fill="currentColor" aria-hidden>
          <circle cx="12" cy="5" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="12" cy="19" r="1.7" />
        </svg>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="menu"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.99 }}
            transition={{ duration: 0.16, ease: EASE }}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "absolute right-0 top-[calc(100%+6px)] z-30 w-[196px] overflow-hidden rounded-xl p-1.5",
              "border border-line bg-surface",
              "shadow-[0_18px_40px_-22px_rgba(0,0,0,0.55),0_40px_80px_-30px_rgba(0,0,0,0.5)]",
            )}
          >
            {primary.map((a) => (
              <MenuRow key={a.k} action={a} onRun={run} />
            ))}

            <div className="my-1 h-px bg-line/70" />

            <MenuRow
              action={{
                k: "delete",
                label: "Delete",
                d: "M4.5 6.5h15M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5",
                fn: () => d.requestDelete(file),
                danger: true,
              }}
              onRun={run}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function MenuRow({
  action,
  onRun,
}: {
  action: MenuAction;
  onRun: (fn: () => void) => (e: React.MouseEvent) => void;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onRun(action.fn)}
      className={cn(
        "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left outline-none",
        "font-body text-[13.5px] transition-colors duration-150 focus-visible:bg-card",
        action.danger
          ? "text-fg hover:bg-card hover:text-heading"
          : "text-heading hover:bg-card",
      )}
    >
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={action.danger ? "text-muted" : "text-muted"}
      >
        <path d={action.d} />
      </svg>
      {action.label}
    </button>
  );
}

export default FileActionsMenu;
