"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { X } from "lucide-react";
import type { SourceRef } from "@/lib/chat-stream";

const Preview = dynamic(() => import("./PdfEvidencePreview"), {
  ssr: false,
  loading: () => <p role="status" className="mt-4 text-sm text-fg">Loading document preview…</p>,
});
const media = "(min-width: 1100px)";
function subscribe(listener: () => void) {
  const query = window.matchMedia(media);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}
const wideScreen = () => window.matchMedia(media).matches;
const serverScreen = () => false;

export function PdfSourcePanel({ source, onClose, onOpen }: {
  source: SourceRef & { pageNumber: number };
  onClose: () => void;
  onOpen: () => void;
}) {
  const wide = useSyncExternalStore(subscribe, wideScreen, serverScreen);
  const dialog = useRef<HTMLDialogElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!wide && element && !element.open) element.showModal();
    closeButton.current?.focus({ preventScroll: true });
  }, [wide, source.fileId, source.pageNumber]);
  const body = (
    <>
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="min-w-0">
          <h2 className="truncate text-sm font-semibold text-heading" title={source.name}>{source.name}</h2>
          <p className="mt-0.5 text-xs text-fg">Citation {source.id} · Page {source.pageNumber}</p>
        </div>
        <button ref={closeButton} type="button" aria-label="Close cited PDF" onClick={onClose}
          className="grid size-10 shrink-0 place-items-center rounded-md hover:bg-card focus-visible:outline-2 focus-visible:outline-accent">
          <X size={18} />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
        <p className="text-sm font-medium text-heading">Cited passage</p>
        <blockquote className="mt-2 whitespace-pre-wrap break-words border-l-2 border-accent-border pl-3 text-sm leading-relaxed text-fg">
          {source.snippets.join("\n\n")}
        </blockquote>
        <Preview key={source.fileId + ":" + source.pageNumber} fileId={source.fileId} name={source.name}
          size={source.size} pageNumber={source.pageNumber} />
        <button type="button" onClick={onOpen} className="mt-3 text-sm font-medium text-accent underline underline-offset-4">
          Open original file
        </button>
      </div>
    </>
  );
  if (wide) return <aside aria-label="Cited PDF" className="flex min-h-0 w-[min(39vw,35rem)] shrink-0 flex-col border-l border-line bg-surface">{body}</aside>;
  return (
    <dialog ref={dialog} aria-label="Cited PDF" className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-surface text-heading"
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="flex h-full flex-col pb-[env(safe-area-inset-bottom)]">{body}</div>
    </dialog>
  );
}
