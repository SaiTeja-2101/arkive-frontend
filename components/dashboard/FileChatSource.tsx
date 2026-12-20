"use client";

import { ArrowRight, ArrowUpRight, FileText, PanelRight, X } from "lucide-react";
import type { RefObject } from "react";
import type { SourceRef } from "@/lib/chat-stream";

export type FileChatScope = {
  fileId: string;
  name: string | null;
  status: "ready" | "file_processing" | "file_processing_failed" | "file_no_text" | "file_unavailable";
};

export const FILE_CHAT_STATUS = {
  ready: "Ready",
  file_processing: "Still processing",
  file_processing_failed: "File processing failed",
  file_no_text: "No readable text",
  file_unavailable: "File unavailable",
} satisfies Record<FileChatScope["status"], string>;

const fileStatusDetails = {
  file_processing: "Atlas can take questions once Arkive finishes reading the file.",
  file_processing_failed: "File processing stopped. Check the file’s status in your library.",
  file_no_text: "Arkive couldn’t extract text from this file.",
  file_unavailable: "This file is unavailable. You can still read the conversation below.",
};

export function FileChatNotice({ status }: { status: Exclude<FileChatScope["status"], "ready"> }) {
  return (
    <div role="status" className="my-5 rounded-xl border border-line bg-surface px-4 py-3">
      <p className="text-sm font-semibold text-heading">{FILE_CHAT_STATUS[status]}</p>
      <p className="mt-1 text-sm leading-relaxed text-fg">{fileStatusDetails[status]}</p>
    </div>
  );
}

export function FileChatEmpty({ onSummarize }: { onSummarize: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-1 py-16 text-center sm:py-24">
      <span className="grid size-14 place-items-center rounded-2xl border border-accent-border bg-accent-subtle text-accent">
        <FileText size={26} strokeWidth={1.45} aria-hidden />
      </span>
      <h1 className="mt-6 font-heading text-3xl font-semibold tracking-tight text-heading sm:text-4xl">Ask about this file</h1>
      <p className="mt-3 max-w-xs text-sm leading-6 text-fg">Find a specific detail or ask for an explanation. Citations open the passages behind each answer.</p>
      <button
        type="button"
        onClick={onSummarize}
        className="mt-6 inline-flex min-h-11 items-center gap-2.5 rounded-xl border border-accent-border bg-accent-subtle px-4 text-sm font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-on focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      >
        Summarize this file
        <ArrowRight size={16} aria-hidden />
      </button>
    </div>
  );
}

export function FileChatSource({
  scope,
  passage,
  onOpenFile,
  panelRef,
  dialogRef,
}: {
  scope: FileChatScope;
  passage: SourceRef | null;
  onOpenFile: () => void;
  panelRef: RefObject<HTMLElement | null>;
  dialogRef: RefObject<HTMLDialogElement | null>;
}) {
  const body = (
    <>
      <div className="border-b border-line px-5 pb-5 pt-5">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-line bg-card text-accent">
            <FileText size={18} strokeWidth={1.55} aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="break-words text-sm font-semibold leading-5 text-heading">{scope.name ?? "Unavailable file"}</p>
            {scope.status !== "ready" && <p className="mt-0.5 text-xs text-muted">{FILE_CHAT_STATUS[scope.status]}</p>}
          </div>
        </div>
        {scope.status !== "file_unavailable" && (
          <button
            type="button"
            onClick={onOpenFile}
            className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-heading transition-colors hover:border-accent-border hover:text-accent focus-visible:outline-2 focus-visible:outline-accent"
          >
            Open file <ArrowUpRight size={14} aria-hidden />
          </button>
        )}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5" aria-live="polite">
        {passage ? (
          <>
            <div className="flex items-center gap-2">
              <span className="grid min-w-6 place-items-center rounded border border-accent-border bg-accent-subtle px-1.5 py-0.5 font-mono text-xs text-accent">
                {passage.id}
              </span>
              <p className="text-sm font-semibold text-heading">Cited passage</p>
            </div>
            <blockquote className="mt-4 whitespace-pre-wrap break-words border-l-2 border-accent-border pl-4 text-sm leading-6 text-fg">
              {passage.snippets.join("\n\n")}
            </blockquote>
          </>
        ) : (
          <p className="text-sm leading-6 text-muted">Select a citation in an answer to read its passage here.</p>
        )}
      </div>
    </>
  );

  return (
    <>
      <aside ref={panelRef} aria-label="Chat source" className="hidden min-h-0 w-[280px] shrink-0 flex-col border-l border-line/80 bg-surface/70 @min-[760px]:flex">
        <h2 className="flex h-[57px] shrink-0 items-center gap-2.5 border-b border-line/70 px-5 font-heading text-sm font-semibold text-heading">
          <PanelRight size={16} strokeWidth={1.65} className="text-accent" aria-hidden /> Source
        </h2>
        {body}
      </aside>
      <dialog
        ref={dialogRef}
        aria-labelledby="atlas-source-sheet-title"
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[78dvh] w-full max-w-none overflow-hidden rounded-t-2xl border border-line bg-surface text-heading shadow-2xl backdrop:bg-bg/70 @min-[760px]:hidden"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="flex max-h-[78dvh] min-h-0 flex-col pb-[env(safe-area-inset-bottom)]">
          <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-5">
            <h2 id="atlas-source-sheet-title" className="font-heading text-sm font-semibold">Source</h2>
            <button
              type="button"
              aria-label="Close source"
              onClick={() => dialogRef.current?.close()}
              className="grid size-9 place-items-center rounded-lg text-muted hover:bg-card hover:text-heading focus-visible:outline-2 focus-visible:outline-accent"
            >
              <X size={18} aria-hidden />
            </button>
          </div>
          {body}
        </div>
      </dialog>
    </>
  );
}
