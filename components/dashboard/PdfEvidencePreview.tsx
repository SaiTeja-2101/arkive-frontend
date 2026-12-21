"use client";

import { useEffect, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getFileDownloadUrl } from "@/lib/api";
import { canBufferPreview, loadBufferedPreview } from "./load-file-preview";

export default function PdfEvidencePreview({ fileId, name, size, pageNumber }: {
  fileId: string; name: string; size?: number; pageNumber: number;
}) {
  const [document, setDocument] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(pageNumber);
  const [width, setWidth] = useState(0);
  const [renderedPage, setRenderedPage] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [renderError, setRenderError] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    let task: PDFDocumentLoadingTask | undefined;
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]);
    async function load() {
      try {
        if (!canBufferPreview("pdf", size ?? 0)) throw new Error("This file exceeds the preview size limit.");
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).href;
        const url = await getFileDownloadUrl(fileId, false, signal);
        const data = await loadBufferedPreview("pdf", { mime: "application/pdf", name, size: size ?? 0 }, url, signal);
        if (data.kind !== "pdf") throw new Error("This file could not be read as a PDF.");
        const bytes = new Uint8Array(await data.blob.arrayBuffer());
        signal.throwIfAborted();
        task = pdfjs.getDocument({ data: bytes, useSystemFonts: true });
        const loaded = await task.promise;
        signal.throwIfAborted();
        if (pageNumber > loaded.numPages) throw new Error("This page is unavailable.");
        setDocument(loaded);
      } catch (error) {
        if (!controller.signal.aborted) {
          const message = error instanceof Error ? error.message : "";
          setLoadError(message.startsWith("This ") ? message : "The original page couldn’t be opened.");
        }
      }
    }
    void load();
    return () => {
      controller.abort();
      void task?.destroy().catch(() => {});
    };
  }, [fileId, name, size, pageNumber]);

  useEffect(() => {
    if (!frame.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!document || !canvas.current || width <= 0) return;
    const target = canvas.current;
    let cancelled = false;
    let task: RenderTask | undefined;
    async function draw() {
      try {
        const pdfPage = await document!.getPage(page);
        if (cancelled) return;
        const natural = pdfPage.getViewport({ scale: 1 });
        const scale = Math.min(width / natural.width, 2);
        const viewport = pdfPage.getViewport({ scale: scale * Math.min(window.devicePixelRatio || 1, 2) });
        target.width = Math.ceil(viewport.width);
        target.height = Math.ceil(viewport.height);
        task = pdfPage.render({ canvas: target, viewport });
        await task.promise;
        if (!cancelled) {
          setRenderedPage(page);
          setRenderError(false);
        }
      } catch {
        if (!cancelled) setRenderError(true);
      }
    }
    void draw();
    return () => { cancelled = true; task?.cancel(); };
  }, [document, page, width]);

  const error = loadError || (renderError ? "The original page couldn’t be rendered." : "");
  return (
    <div className="mt-4 overflow-hidden rounded-lg border border-line bg-bg">
      <div className="flex min-h-11 items-center justify-between gap-2 border-b border-line px-2">
        <button type="button" aria-label="Previous PDF page" className="grid size-9 place-items-center rounded hover:bg-card disabled:opacity-35"
          disabled={!document || page <= 1} onClick={() => setPage((value) => value - 1)}><ChevronLeft size={16} /></button>
        <p className="text-sm font-medium text-heading" aria-live="polite">
          {page === pageNumber ? "Cited page" : "Page"} {page}{document ? " of " + document.numPages : ""}
        </p>
        <button type="button" aria-label="Next PDF page" className="grid size-9 place-items-center rounded hover:bg-card disabled:opacity-35"
          disabled={!document || page >= document.numPages} onClick={() => setPage((value) => value + 1)}><ChevronRight size={16} /></button>
      </div>
      <div ref={frame} className="min-w-0 px-2.5 py-3">
        {error ? <p role="status" className="p-3 text-sm text-fg">{error} Use the excerpt or open the original file.</p>
          : renderedPage !== page && <p role="status" className="p-3 text-sm text-fg">Opening page {page}…</p>}
        <canvas ref={canvas} data-pdf-page={renderedPage || undefined} aria-label={"PDF page " + page}
          className={renderedPage === page && !error ? "mx-auto block h-auto w-full rounded-sm bg-white" : "hidden"} />
      </div>
    </div>
  );
}
