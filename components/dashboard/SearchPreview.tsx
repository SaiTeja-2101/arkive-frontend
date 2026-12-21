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
        "fixed inset-0 m-0 h-dvh max-h-none w-dvw max-w-dvw overflow-hidden border-0 bg-surface p-0 text-fg backdrop:bg-black/55 open:flex open:flex-col lg:min-w-0 lg:max-w-none lg:rounded-lg lg:border lg:border-line",
        expanded
          ? "lg:inset-4 lg:h-[calc(100dvh-2rem)] lg:w-[calc(100dvw-2rem)]"
          : "workspace-search-docked lg:static lg:w-full",
      )}
    >
      <header className="shrink-0 border-b border-line bg-surface px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-start justify-between gap-2 max-lg:flex-wrap">
          <button id="search-preview-close" ref={closeRef} type="button" onClick={onClose}
            className="workspace-button workspace-quiet -ml-2 lg:order-last lg:ml-0 lg:w-9 lg:p-0"
            aria-label="Back to results" title="Back to results">
            <ArrowLeft size={18} aria-hidden="true" className="lg:hidden" />
            <span className="lg:hidden">Back to results</span>
            <X size={18} aria-hidden="true" className="hidden lg:block" />
          </button>
          <div className="min-w-0 max-lg:basis-full">
            <h2 id="search-preview-title" title={filename} className="workspace-section-title truncate">{filename}</h2>
            <p className="workspace-meta mt-0.5 min-h-4">{file && formatBytes(file.size)}</p>
          </div>
        </div>
        <div className="workspace-preview-actions mt-3">
          {file && (
            <>
              <button type="button" disabled={downloading} onClick={handleDownload} className="workspace-button">
                <Download size={16} aria-hidden="true" />
                <span className="min-w-[6.4em] text-left">{downloading ? "Downloading…" : "Download"}</span>
              </button>
              <AskThisFileButton key={file.id} fileId={file.id} />
              {file.mime.startsWith("image/") && <ScreenshotTextActions fileId={file.id} />}
              {file.mime === "application/pdf" && <PdfPagePreparation fileId={file.id} />}
            </>
          )}
          <button type="button" ref={expandRef} onClick={toggleExpanded}
            className="workspace-button workspace-quiet ml-auto hidden lg:inline-flex">
            {expanded ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
            {expanded ? "Dock preview" : "Expand preview"}
          </button>
        </div>
        {downloadError && <p role="alert" className="workspace-meta mt-2">The download couldn’t start. Try again.</p>}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-bg pb-[env(safe-area-inset-bottom)]">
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
