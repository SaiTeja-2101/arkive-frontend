"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Download, Maximize2, Minimize2, X } from "lucide-react";
import { apiFetch, downloadFile, type BackendFile } from "@/lib/api";
import { cn } from "@/lib/utils";
import { backendToFileItem, formatBytes, type FileItem } from "./data";
import { FilePreview, PreviewLoading, PreviewMessage } from "./FilePreview";
import { AskThisFileButton } from "./AskThisFileButton";
import { ScreenshotTextActions } from "./ScreenshotTextActions";
import { PdfPagePreparation } from "./PdfPagePreparation";

type Detail =
  | { status: "loading" }
  | { status: "ready"; file: BackendFile }
  | { status: "error"; missing: boolean };

export function SearchPreview({ fileId, name, onClose, onOpened }: {
  fileId: string;
  name?: string;
  onClose: () => void;
  onOpened: (file: FileItem) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const expandRef = useRef<HTMLButtonElement>(null);
  const restoreExpandFocus = useRef(false);
  const [expanded, setExpanded] = useState(false);
  const [detail, setDetail] = useState<Detail>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const docked = window.matchMedia("(min-width: 64rem)");
    let savedOverflow: string | null = null;

    function releaseScrollLock() {
      if (savedOverflow === null) return;
      document.body.style.overflow = savedOverflow;
      savedOverflow = null;
    }

    function presentPreview() {
      if (!dialog) return;
      if (dialog.open) dialog.close();
      releaseScrollLock();
      if (docked.matches && !expanded) {
        dialog.show();
      } else {
        savedOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        dialog.showModal();
      }
      const focus = docked.matches && restoreExpandFocus.current ? expandRef.current : closeRef.current;
      restoreExpandFocus.current = false;
      focus?.focus({ preventScroll: true });
    }

    presentPreview();
    docked.addEventListener("change", presentPreview);
    return () => {
      docked.removeEventListener("change", presentPreview);
      if (dialog.open) dialog.close();
      releaseScrollLock();
    };
  }, [expanded]);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
    void apiFetch<{ file: BackendFile }>("/api/files/" + fileId, { signal, cache: "no-store" }).then(({ file }) => {
      if (!signal.aborted) {
        setDetail({ status: "ready", file });
        onOpened(backendToFileItem(file));
      }
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) {
        setDetail({ status: "error", missing: error instanceof Error && error.message === "not_found" });
      }
    });
    return () => controller.abort();
  }, [fileId, attempt, onOpened]);

  const file = detail.status === "ready" ? detail.file : null;
  const filename = file?.name ?? name ?? "File preview";

  async function handleDownload() {
    setDownloading(true);
    setDownloadError(false);
    try {
      await downloadFile(fileId);
    } catch {
      setDownloadError(true);
    } finally {
      setDownloading(false);
    }
  }

  function toggleExpanded() {
    restoreExpandFocus.current = true;
    setExpanded((current) => !current);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="search-preview-title"
      onCancel={(event) => {
        event.preventDefault();
        if (document.fullscreenElement) return;
        if (expanded && window.matchMedia("(min-width: 64rem)").matches) toggleExpanded();
        else onClose();
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && !document.fullscreenElement && !event.currentTarget.matches(":modal")) {
          event.stopPropagation();
          onClose();
        }
      }}
      className={cn(
        "fixed inset-0 m-0 h-dvh max-h-none w-dvw max-w-dvw overflow-hidden border-0 bg-surface p-0 text-fg backdrop:bg-bg open:flex open:flex-col lg:min-w-0 lg:max-w-none lg:rounded-xl lg:border lg:border-line-strong lg:shadow-sm",
        expanded
          ? "lg:inset-4 lg:h-[calc(100dvh-2rem)] lg:w-[calc(100dvw-2rem)] lg:backdrop:bg-bg/85"
          : "lg:static lg:h-[calc(max(21rem,100dvh-22rem)+3rem+2px)] lg:w-full",
      )}
    >
      <header className="shrink-0 border-b border-line bg-surface">
        <div className="flex items-center justify-between gap-3 px-3 py-2 lg:px-4">
          <button id="search-preview-close" ref={closeRef} type="button" onClick={onClose}
            className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-medium text-heading hover:bg-card focus-visible:outline-2 focus-visible:outline-accent lg:order-last lg:w-10 lg:justify-center"
            aria-label="Back to results" title="Back to results">
            <ArrowLeft size={18} aria-hidden="true" className="lg:hidden" />
            <span className="lg:hidden">Back to results</span>
            <X size={19} aria-hidden="true" className="hidden lg:block" />
          </button>
          <div className="hidden items-center lg:flex">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-accent" />
            <span className="px-2 text-sm font-medium text-fg">Preview</span>
          </div>
          <button type="button" ref={expandRef} onClick={toggleExpanded}
            className="ml-auto hidden h-10 shrink-0 items-center gap-2 rounded-lg border border-line-strong px-3 text-sm font-semibold text-heading hover:bg-card focus-visible:outline-2 focus-visible:outline-accent lg:inline-flex">
            {expanded ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
            {expanded ? "Dock preview" : "Expand preview"}
          </button>
          {file && (
            <button type="button" disabled={downloading} onClick={handleDownload}
              className="inline-flex min-h-10 min-w-0 items-center gap-2 rounded-lg border border-line-strong px-2.5 text-sm font-semibold text-heading hover:bg-card focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60">
              <Download size={16} aria-hidden="true" /> {downloading ? "Downloading…" : "Download"}
            </button>
          )}
        </div>
        <div className="min-w-0 px-4 pb-3 lg:px-5">
          <h2 id="search-preview-title" title={filename} className="truncate font-heading text-lg font-semibold tracking-tight text-heading">{filename}</h2>
          {file && (
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="font-mono text-xs text-fg/75">{formatBytes(file.size)}</p>
              <AskThisFileButton key={file.id} fileId={file.id} />
            </div>
          )}
          {downloadError && <p role="alert" className="mt-2 text-sm text-fg">The download couldn’t start. Try again.</p>}
          {file?.mime.startsWith("image/") && <ScreenshotTextActions key={file.id} fileId={file.id} />}
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-card/45">
        {file?.mime === "application/pdf" && <PdfPagePreparation key={file.id} fileId={file.id} />}
        {file && <FilePreview file={file} />}
        {detail.status === "loading" && <PreviewLoading />}
        {detail.status === "error" && (
          <PreviewMessage
            message={detail.missing ? "This file is no longer available." : "The file couldn’t be loaded."}
            showDownload={false}
            onRetry={detail.missing ? undefined : () => {
              setDetail({ status: "loading" });
              setAttempt((value) => value + 1);
            }}
          />
        )}
      </div>
    </dialog>
  );
}
