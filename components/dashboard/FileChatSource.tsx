"use client";

import { ArrowUpRight, BookOpenText, PanelRight, X } from "lucide-react";
import { FileGlyph } from "./FileGlyph";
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
    <div role="status" className="workspace-panel my-5 px-4 py-3">
      <p className="text-sm font-semibold text-heading">{FILE_CHAT_STATUS[status]}</p>
      <p className="mt-1 text-sm leading-relaxed text-fg">{fileStatusDetails[status]}</p>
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
      <div className="max-h-[48%] overflow-y-auto border-b border-line p-5">
        <div className="flex items-start gap-3">
          <FileGlyph name={scope.name ?? ""} size={32} />
          <div className="min-w-0">
            <p className="wrap-anywhere text-sm font-semibold leading-5 text-heading">{scope.name ?? "Unavailable file"}</p>
            {scope.status !== "ready" && <p className="mt-0.5 text-xs text-muted">{FILE_CHAT_STATUS[scope.status]}</p>}
          </div>
        </div>
        {scope.status !== "file_unavailable" && (
          <button
            type="button"
            onClick={onOpenFile}
            className="workspace-button mt-4 w-full"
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
            <blockquote className="atlas-passage">
              {passage.snippets.join("\n\n")}
            </blockquote>
          </>
        ) : (
          <div className="flex flex-col items-center gap-3 py-8 text-center text-muted">
            <BookOpenText size={26} strokeWidth={1.5} aria-hidden="true" />
            <p className="max-w-[210px] text-[13px] leading-5">Select a citation in an answer to read its passage here.</p>
          </div>
        )}
      </div>
    </>
  );

  return (
    <>
      <aside ref={panelRef} aria-label="Chat source" className="hidden min-h-0 w-[clamp(260px,32%,360px)] shrink-0 flex-col border-l border-line bg-surface @min-[760px]:flex">
        <h2 className="flex h-14 shrink-0 items-center gap-2.5 border-b border-line/70 px-5 font-heading text-sm font-semibold text-heading">
          <PanelRight size={16} strokeWidth={1.65} className="text-accent" aria-hidden /> Source
        </h2>
        {body}
      </aside>
      <dialog
        ref={dialogRef}
        aria-labelledby="atlas-source-sheet-title"
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[78dvh] w-full max-w-none overflow-hidden rounded-t-lg border border-line bg-surface text-heading shadow-2xl backdrop:bg-black/55 @min-[760px]:hidden"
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
              className="workspace-button workspace-icon"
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
