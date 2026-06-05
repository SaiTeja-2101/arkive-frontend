"use client";

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  createShareLink,
  listShareLinks,
  revokeShareLink,
  type ShareLink,
} from "@/lib/api";
import { kindForName, type FileItem } from "./data";
import { Spinner } from "./Spinner";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* ShareDialog — public "copy link" sharing (Dropbox-style, Image #34).        */
/*                                                                             */
/* Arkive shares via opaque tokens (no recipient accounts), so this is a       */
/* link-centric dialog: open it and a link exists (created on demand), copy    */
/* it, or revoke it under "Manage". Reuses the file-viewer share helpers.      */
/* -------------------------------------------------------------------------- */
export function ShareDialog({
  open,
  file,
  onClose,
  onChanged,
}: {
  open: boolean;
  file: FileItem | null;
  onClose: () => void;
  /** Fired after a link is created or revoked so "Shared" can refresh. */
  onChanged?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const [link, setLink] = useState<ShareLink | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);

  const fileId = file?.id ?? null;

  // On open: load existing links; create one on demand if there are none.
  useEffect(() => {
    if (!open || !fileId) return;
    let cancelled = false;
    setLoading(true);
    setManageOpen(false);
    setCopied(false);
    (async () => {
      try {
        let links = await listShareLinks(fileId);
        if (links.length === 0) {
          const created = await createShareLink(fileId);
          links = [created];
          onChanged?.();
        }
        if (!cancelled) setLink(links[0] ?? null);
      } catch {
        if (!cancelled) setLink(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, fileId, onChanged]);

  // Reset transient state shortly after close.
  useEffect(() => {
    if (open) return;
    const t = window.setTimeout(() => {
      setLink(null);
      setLoading(true);
      setBusy(false);
      setCopied(false);
      setManageOpen(false);
    }, 220);
    return () => window.clearTimeout(t);
  }, [open]);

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

  const handleCopy = useCallback(async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard may be blocked; the URL is still visible to copy by hand */
    }
  }, [link]);

  const handleRevoke = useCallback(async () => {
    if (!link) return;
    setBusy(true);
    try {
      await revokeShareLink(link.id);
      setLink(null);
      onChanged?.();
    } catch {
      /* best-effort */
    } finally {
      setBusy(false);
      setManageOpen(false);
    }
  }, [link, onChanged]);

  const handleRecreate = useCallback(async () => {
    if (!fileId) return;
    setBusy(true);
    try {
      const created = await createShareLink(fileId);
      setLink(created);
      onChanged?.();
    } catch {
      /* best-effort */
    } finally {
      setBusy(false);
    }
  }, [fileId, onChanged]);

  const name = file?.name ?? "";
  const kind = file?.kind ?? (name ? kindForName(name) : "FILE");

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
              role="dialog"
              aria-modal="true"
              aria-label={`Share ${name}`}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.99 }}
              transition={{ duration: 0.22, ease: EASE }}
              className={cn(
                "relative w-[92%] max-w-[460px] overflow-hidden rounded-2xl",
                "border border-line bg-surface",
                "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_7%,transparent)_inset,0_28px_60px_-22px_rgba(0,0,0,0.55),0_60px_120px_-30px_rgba(0,0,0,0.6)]",
              )}
            >
              {/* Header */}
              <div className="flex items-start gap-3 px-6 pt-6">
                <span
                  aria-hidden
                  className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-md border border-line bg-card font-mono text-[10.5px] font-medium tracking-tight text-fg"
                >
                  {kind}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-heading text-[19px] font-semibold tracking-[-0.018em] text-heading">
                    Copy link
                  </h2>
                  <p className="mt-0.5 truncate font-mono text-[12.5px] text-fg">
                    {name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => !busy && onClose()}
                  aria-label="Close"
                  className="inline-grid h-8 w-8 shrink-0 place-items-center rounded-md text-muted outline-none transition-colors duration-200 hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>
              </div>

              {/* Body */}
              <div className="px-6 pb-2 pt-5">
                {loading ? (
                  <div className="flex h-[46px] items-center gap-2 rounded-lg border border-line bg-card/50 px-3.5">
                    <Spinner size={15} />
                    <span className="font-body text-[13px] text-muted">
                      Preparing a link…
                    </span>
                  </div>
                ) : link ? (
                  <div className="flex items-center gap-2 rounded-lg border border-line bg-card/60 py-1.5 pl-3.5 pr-1.5">
                    <input
                      readOnly
                      value={link.url}
                      onFocus={(e) => e.currentTarget.select()}
                      className="min-w-0 flex-1 bg-transparent font-mono text-[12.5px] text-fg outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCopy}
                      className={cn(
                        "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-3 outline-none",
                        "bg-accent font-body text-[13px] font-semibold text-accent-on",
                        "transition-colors duration-200 hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent/50",
                      )}
                    >
                      {copied ? (
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                          <path d="M5 12l5 5 9-11" />
                        </svg>
                      ) : null}
                      {copied ? "Copied" : "Copy link"}
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-dashed border-line bg-card/40 px-3.5 py-3">
                    <span className="font-body text-[13px] text-muted">
                      Sharing is off for this file.
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRecreate}
                      className="inline-flex h-8 items-center gap-1.5 rounded-full bg-accent px-3.5 font-body text-[12.5px] font-semibold text-accent-on outline-none transition-colors hover:bg-accent-hover disabled:opacity-60"
                    >
                      {busy && <Spinner size={13} className="text-accent-on" />}
                      Create link
                    </button>
                  </div>
                )}
              </div>

              {/* Footer — access note + manage */}
              <div className="mt-3 flex items-center justify-between gap-3 border-t border-line/80 bg-bg/60 px-6 py-3.5">
                <div className="flex items-center gap-2 font-body text-[12.5px] text-fg">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="text-muted">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                  </svg>
                  Anyone with the link can view &amp; download
                </div>

                {link && (
                  <div className="relative">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setManageOpen((v) => !v)}
                      className={cn(
                        "inline-flex h-8 items-center gap-1 rounded-full px-3 outline-none",
                        "font-body text-[12.5px] font-medium text-fg",
                        "transition-colors duration-200 hover:bg-card hover:text-heading",
                        "focus-visible:ring-2 focus-visible:ring-accent/40 disabled:opacity-60",
                      )}
                    >
                      {busy ? <Spinner size={13} /> : "Manage"}
                      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </button>
                    <AnimatePresence>
                      {manageOpen && (
                        <motion.div
                          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 4 }}
                          transition={{ duration: 0.16, ease: EASE }}
                          className="absolute bottom-[calc(100%+8px)] right-0 w-[200px] overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-[0_18px_40px_-22px_rgba(0,0,0,0.55)]"
                        >
                          <button
                            type="button"
                            onClick={handleRevoke}
                            className="flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left font-body text-[13px] text-heading outline-none transition-colors hover:bg-card"
                          >
                            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className="text-muted">
                              <path d="M6 6l12 12M18 6L6 18" />
                            </svg>
                            Revoke link
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default ShareDialog;
