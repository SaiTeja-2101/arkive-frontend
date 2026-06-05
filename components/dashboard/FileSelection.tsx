"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  addFileToCollection,
  deleteFile,
  downloadFile,
  type BackendCollectionSummary,
} from "@/lib/api";
import { Spinner } from "./Spinner";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* Selection hook — tracks the set of selected file ids for one surface.        */
/* -------------------------------------------------------------------------- */
export function useFileSelection() {
  const [selected, setSelected] = useState<Set<string>>(new Set());

  const toggle = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const clear = useCallback(() => setSelected(new Set()), []);
  const isSelected = useCallback((id: string) => selected.has(id), [selected]);

  return {
    selected,
    ids: useMemo(() => [...selected], [selected]),
    count: selected.size,
    active: selected.size > 0,
    toggle,
    clear,
    isSelected,
  };
}

/* -------------------------------------------------------------------------- */
/* Selection checkbox — overlaid on a file card/row when selecting             */
/* -------------------------------------------------------------------------- */
export function SelectCheck({
  checked,
  onToggle,
  className,
}: {
  checked: boolean;
  onToggle: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={checked ? "Deselect" : "Select"}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={cn(
        "grid h-[20px] w-[20px] shrink-0 place-items-center rounded-[6px] border outline-none transition-colors duration-150",
        checked
          ? "border-accent bg-accent text-accent-on"
          : "border-line-strong bg-surface text-transparent hover:border-accent-border",
        "focus-visible:ring-2 focus-visible:ring-accent/40",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 12l5 5 9-11" />
      </svg>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* SelectionBar — floating bulk-action bar shown when ≥1 file is selected       */
/* -------------------------------------------------------------------------- */
export function SelectionBar({
  count,
  ids,
  collections,
  onClear,
  onChanged,
}: {
  count: number;
  ids: string[];
  collections: BackendCollectionSummary[];
  onClear: () => void;
  /** Called after a bulk mutation (delete / add) so the surface can refresh. */
  onChanged: (action: "deleted" | "added") => void;
}) {
  const reduceMotion = useReducedMotion();
  const [busy, setBusy] = useState<null | "download" | "delete" | "add">(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Manual collections only — adding to an auto-collection fights the categoriser.
  const manualCollections = useMemo(
    () => collections.filter((c) => c.kind === "manual"),
    [collections],
  );

  useEffect(() => {
    if (!pickerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!containerRef.current?.contains(e.target as Node)) setPickerOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [pickerOpen]);

  const handleDownload = async () => {
    setBusy("download");
    for (const id of ids) {
      try {
        await downloadFile(id);
        await new Promise((r) => setTimeout(r, 150)); // stagger so browsers allow it
      } catch (e) {
        console.error("bulk download failed", e);
      }
    }
    setBusy(null);
  };

  const handleDelete = async () => {
    setBusy("delete");
    for (const id of ids) {
      try {
        await deleteFile(id);
      } catch (e) {
        console.error("bulk delete failed", e);
      }
    }
    setBusy(null);
    setConfirmDelete(false);
    onChanged("deleted");
  };

  const handleAddTo = async (collectionId: string) => {
    setBusy("add");
    for (const id of ids) {
      try {
        await addFileToCollection(collectionId, id);
      } catch (e) {
        console.error("bulk add failed", e);
      }
    }
    setBusy(null);
    setPickerOpen(false);
    onChanged("added");
  };

  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.div
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          transition={{ duration: 0.24, ease: EASE }}
          className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2"
        >
          <div
            ref={containerRef}
            className={cn(
              "relative flex items-center gap-1 rounded-full pl-4 pr-1.5 py-1.5",
              "border border-line bg-surface/95 backdrop-blur-xl",
              "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_6%,transparent)_inset,0_18px_40px_-18px_rgba(0,0,0,0.55),0_40px_80px_-30px_rgba(0,0,0,0.6)]",
            )}
          >
            <span className="mr-1 font-mono text-[12.5px] tabular-nums text-heading">
              {count} selected
            </span>

            {/* Add to collection */}
            <div className="relative">
              <BarButton
                label="Add to"
                onClick={() => setPickerOpen((v) => !v)}
                busy={busy === "add"}
                glyph="M4 9.5h5l1.6-2H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10.5a1 1 0 0 1 1-1z"
              />
              <AnimatePresence>
                {pickerOpen && (
                  <motion.div
                    initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.16, ease: EASE }}
                    className="absolute bottom-[calc(100%+10px)] left-0 max-h-[260px] w-[240px] overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-[0_18px_40px_-22px_rgba(0,0,0,0.55)]"
                  >
                    {manualCollections.length === 0 ? (
                      <p className="px-2.5 py-2 font-body text-[12.5px] text-muted">
                        No collections of your own yet. Create one from the Collections page first.
                      </p>
                    ) : (
                      manualCollections.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => void handleAddTo(c.id)}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-2 text-left outline-none transition-colors hover:bg-card"
                        >
                          <span className="truncate font-body text-[13.5px] text-heading">
                            {c.name}
                          </span>
                          <span className="font-mono text-[11px] text-muted">
                            {c.fileCount}
                          </span>
                        </button>
                      ))
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <BarButton
              label="Download"
              onClick={() => void handleDownload()}
              busy={busy === "download"}
              glyph="M12 4v10m0 0l-4-4m4 4l4-4M5 20h14"
            />

            {confirmDelete ? (
              <div className="flex items-center gap-1 rounded-full bg-card px-1 py-0.5">
                <span className="px-2 font-body text-[12.5px] text-heading">Delete?</span>
                <button
                  type="button"
                  onClick={() => void handleDelete()}
                  disabled={busy === "delete"}
                  className="inline-flex h-8 items-center rounded-full border border-line bg-surface px-3 font-body text-[12.5px] font-medium text-heading outline-none hover:border-line-strong disabled:opacity-50"
                >
                  {busy === "delete" ? "…" : "Yes"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="inline-flex h-8 items-center rounded-full px-2.5 font-body text-[12.5px] text-muted outline-none hover:text-heading"
                >
                  No
                </button>
              </div>
            ) : (
              <BarButton
                label="Delete"
                onClick={() => setConfirmDelete(true)}
                glyph="M4.5 6.5h15M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5"
              />
            )}

            <span aria-hidden className="mx-0.5 h-5 w-px bg-line" />
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear selection"
              className="inline-grid h-9 w-9 place-items-center rounded-full text-muted outline-none transition-colors hover:bg-card hover:text-heading"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function BarButton({
  label,
  glyph,
  onClick,
  busy,
}: {
  label: string;
  glyph: string;
  onClick: () => void;
  busy?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-full px-3 outline-none",
        "font-body text-[13px] font-medium text-fg",
        "transition-colors duration-200 hover:bg-card hover:text-heading",
        "focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-60",
      )}
    >
      {busy ? (
        <Spinner size={14} />
      ) : (
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
          <path d={glyph} />
        </svg>
      )}
      {label}
    </button>
  );
}
