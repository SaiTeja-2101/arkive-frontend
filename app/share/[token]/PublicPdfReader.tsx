"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy, RenderTask } from "pdfjs-dist";
import { ChevronLeft, ChevronRight, Maximize, Minimize, Minus, Plus, X } from "lucide-react";
import type { PublicShare } from "@/lib/api";
import { canBufferPreview, loadBufferedPreview } from "@/components/dashboard/load-file-preview";
import { PreviewLoading } from "@/components/dashboard/FilePreview";
import styles from "./reader.module.css";

type Source = { share: PublicShare; onRetry: () => void };

export default function PublicPdfReader({ share, onRetry }: Source) {
  const [pdf, setPdf] = useState<PDFDocumentProxy>();
  const [error, setError] = useState("");
  const { url, file } = share;
  const tooLarge = !canBufferPreview("pdf", file.size);

  useEffect(() => {
    if (tooLarge) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]);
    let task: PDFDocumentLoadingTask | undefined;
    async function open() {
      try {
        const lib = await import("pdfjs-dist");
        signal.throwIfAborted();
        lib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).href;
        const data = await loadBufferedPreview("pdf", file, url, signal);
        if (data.kind !== "pdf") throw new Error();
        const bytes = new Uint8Array(await data.blob.arrayBuffer());
        signal.throwIfAborted();
        task = lib.getDocument({ data: bytes, useSystemFonts: true });
        const loaded = await task.promise;
        signal.throwIfAborted();
        if (!loaded.numPages) throw new Error();
        setPdf(loaded);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error && err.name === "PasswordException"
            ? "Open the original PDF to enter its password." : "This PDF couldn’t be previewed.");
        }
      }
    }
    void open();
    return () => {
      controller.abort();
      void task?.destroy().catch(() => {});
    };
  }, [file, tooLarge, url]);

  if (tooLarge || error) {
    return (
      <div className={styles.problem}>
        <p role="alert">{tooLarge ? "This PDF exceeds the 40 MB preview limit." : error}</p>
        <div>
          {!tooLarge && <button type="button" onClick={onRetry}>Retry preview</button>}
          <a href={url} target="_blank" rel="noopener noreferrer">Open original</a>
        </div>
      </div>
    );
  }
  return pdf ? <Reader pdf={pdf} url={url} /> : <PreviewLoading />;
}

const GAP = 16;
const ZOOMS = [50, 75, 90, 100, 110, 125, 150, 175, 200, 250, 300];
const FIT = ZOOMS.indexOf(100);

type PageBox = { index: number; top: number; height: number };

// Keep space for every sheet, but only mount canvases near the viewport.
function pageAt(boxes: PageBox[], y: number) {
  let lo = 0;
  let hi = boxes.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (boxes[mid].top <= y) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function Reader({ pdf, url }: { pdf: PDFDocumentProxy; url: string }) {
  const container = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [anchor, setAnchor] = useState({ index: 0, fraction: 0 });
  const [zoom, setZoom] = useState(FIT);
  const [ratios, setRatios] = useState(new Map<number, number>());
  const [pending, setPending] = useState<number | null>(null);
  const [failed, setFailed] = useState<number | null>(null);
  const [retry, setRetry] = useState({ index: -1, attempt: 0 });
  const [fullscreen, setFullscreen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const count = pdf.numPages;
  const margin = size.width < 640 ? 10 : 24;
  const width = Math.max(1, Math.round(Math.min(892, size.width - margin * 2) * ZOOMS[zoom] / 100));
  const boxes = useMemo(() => {
    let top = margin;
    const pages: PageBox[] = [];
    for (let index = 0; index < count; index++) {
      const ratio = ratios.get(index) ?? ratios.get(0) ?? Math.SQRT2;
      const height = Math.max(1, Math.round(width * ratio));
      pages.push({ index, top, height });
      top += height + GAP;
    }
    return pages;
  }, [count, margin, ratios, width]);

  useLayoutEffect(() => {
    const node = scroller.current!;
    const observer = new ResizeObserver(() => {
      setSize({ width: node.clientWidth, height: node.clientHeight });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Preserve the point on the paper at the top of the reading area when a
  // page above it gets measured, or when zoom, rotation or fullscreen changes.
  const sheet = boxes[anchor.index];
  const scroll = sheet.top - margin + sheet.height * anchor.fraction;
  const previous = useRef({ width, size, margin });
  useLayoutEffect(() => {
    const node = scroller.current!;
    const old = previous.current;
    previous.current = { width, size, margin };
    if (width !== old.width || size.width !== old.size.width) {
      const middle = old.width <= old.size.width ? .5
        : (node.scrollLeft + old.size.width / 2 - old.margin) / old.width;
      node.scrollLeft = margin + width * middle - size.width / 2;
    }
    if (Math.abs(node.scrollTop - scroll) > 1) node.scrollTop = scroll;
  }, [margin, scroll, size, width]);

  function trackPosition(top: number) {
    if (Math.abs(top - scroll) < 1) return;
    const y = Math.max(0, top) + margin;
    const page = boxes[pageAt(boxes, y)];
    setAnchor({ index: page.index, fraction: (y - page.top) / page.height });
  }

  const measure = useCallback((index: number, ratio: number) => {
    setRatios(old => old.get(index) === ratio ? old : new Map(old).set(index, ratio));
  }, []);

  const first = pageAt(boxes, scroll + margin + 1);
  const last = pageAt(boxes, scroll + size.height);
  const active = pageAt(boxes, scroll + margin + Math.min(size.height * .33, boxes[first].height * .5));
  const target = pending ?? active;
  const mounted = boxes.slice(Math.max(0, first - 1), last + 2);
  if (pending !== null && !mounted.some(box => box.index === pending)) mounted.push(boxes[pending]);

  function navigate(delta: number) {
    setFailed(null);
    setPending(old => Math.max(0, Math.min(count - 1, (old ?? active) + delta)));
  }

  const jump = useCallback((box: PageBox, error: boolean) => {
    if (error) {
      setFailed(box.index);
    } else {
      setAnchor({ index: box.index, fraction: 0 });
    }
    setPending(null);
  }, []);

  useEffect(() => {
    function sync() { setFullscreen(document.fullscreenElement === container.current); }
    function keys(event: KeyboardEvent) {
      if (event.key === "Escape") setExpanded(false);
    }
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("keydown", keys);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("keydown", keys);
    };
  }, []);

  async function toggleFullscreen() {
    if (fullscreen) await document.exitFullscreen();
    else if (expanded) setExpanded(false);
    else {
      try { await container.current!.requestFullscreen(); }
      catch { setExpanded(true); } // Mobile browsers without element fullscreen.
    }
  }

  const full = expanded || fullscreen;
  const end = boxes[count - 1];
  return (
    <div ref={container} className={styles.reader} data-expanded={expanded}
      onKeyDown={event => {
        if (event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          navigate(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}>
      <div ref={scroller} tabIndex={0} role="region" aria-label="PDF pages" className={styles.scroll}
        onScroll={event => trackPosition(event.currentTarget.scrollTop)}
        onWheel={() => setPending(null)} onTouchStart={() => setPending(null)}>
        {size.width > 0 && (
          <div className={styles.track} style={{
            width: width + margin * 2,
            height: end.top + Math.max(end.height + 112, size.height - margin),
          }}>
            {mounted.map(box => (
              <Sheet key={box.index === retry.index ? box.index + ":" + retry.attempt : box.index} pdf={pdf} box={box} width={width} measure={measure}
                requested={pending === box.index} jump={jump} url={url} />
            ))}
          </div>
        )}
      </div>
      {failed !== null && (
        <div role="alert" className={styles.notice}>
          <span>Couldn’t open page {failed + 1}.</span>
          <button type="button" onClick={() => {
            setRetry(old => ({ index: failed, attempt: old.attempt + 1 }));
            setPending(failed);
            setFailed(null);
          }}>Retry</button>
          <a href={url} target="_blank" rel="noopener noreferrer">Open original</a>
          <button type="button" aria-label="Dismiss" onClick={() => setFailed(null)}><X size={16} /></button>
        </div>
      )}
      <div className={styles.toolbar} role="group" aria-label="PDF controls" data-busy={pending !== null}>
        <button type="button" aria-label="Previous PDF page" title="Previous page" disabled={target === 0}
          onClick={() => navigate(-1)}><ChevronLeft /></button>
        <span className={styles.counter} aria-live="polite" aria-atomic="true">
          <span className="sr-only">Page </span>{active + 1}<span aria-hidden="true">/</span>
          <span className="sr-only"> of </span><span>{count}</span>
        </span>
        <button type="button" aria-label="Next PDF page" title="Next page" disabled={target === count - 1}
          onClick={() => navigate(1)}><ChevronRight /></button>
        <span className={styles.divider} />
        <button type="button" aria-label="Zoom out of PDF" title="Zoom out" disabled={zoom === 0}
          onClick={() => setZoom(zoom - 1)}><Minus /></button>
        <button type="button" aria-label="Fit PDF to width" title="Fit to width" className={styles.fit}
          onClick={() => setZoom(FIT)}>{ZOOMS[zoom]}%</button>
        <button type="button" aria-label="Zoom in on PDF" title="Zoom in" disabled={zoom === ZOOMS.length - 1}
          onClick={() => setZoom(zoom + 1)}><Plus /></button>
        <span className={styles.divider} />
        <button type="button" aria-label={full ? "Exit fullscreen" : "Enter fullscreen"} title={full ? "Exit fullscreen" : "Fullscreen"}
          onClick={() => void toggleFullscreen()}>{full ? <Minimize /> : <Maximize />}</button>
      </div>
    </div>
  );
}

type SheetProps = {
  pdf: PDFDocumentProxy;
  url: string;
  box: PageBox;
  width: number;
  measure: (index: number, ratio: number) => void;
  requested: boolean;
  jump: (box: PageBox, error: boolean) => void;
};

const Sheet = memo(function Sheet({ pdf, url, box, width, measure, requested, jump }: SheetProps) {
  const { index, top, height } = box;
  const surface = useRef<HTMLDivElement>(null);
  const loadedPage = useRef<PDFPageProxy | undefined>(undefined);
  const [painted, setPainted] = useState(0);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useLayoutEffect(() => {
    if (requested && (painted === width || error)) jump(box, error);
  }, [requested, painted, width, error, jump, box]);

  useEffect(() => {
    const node = surface.current!;
    let cancelled = false;
    let task: RenderTask | undefined;
    async function draw() {
      try {
        const page = await pdf.getPage(index + 1);
        if (cancelled) return;
        loadedPage.current = page;
        const natural = page.getViewport({ scale: 1 });
        const ratio = natural.height / natural.width;
        if (!Number.isFinite(ratio) || ratio <= 0) throw new Error();
        measure(index, ratio);
        // Limit the backing store even on high DPI phones and at 300% zoom.
        const pixels = Math.min(width * Math.min(devicePixelRatio, 2), Math.sqrt(4_000_000 / ratio), 8192 / ratio);
        const viewport = page.getViewport({ scale: pixels / natural.width });
        const canvas = document.createElement("canvas");
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        canvas.dataset.pdfPage = String(index + 1);
        task = page.render({ canvas, viewport });
        await task.promise;
        if (cancelled) return;
        // Swap only after painting, leaving the previous canvas visible during zoom.
        node.replaceChildren(canvas);
        setPainted(width);
        setError(false);
      } catch {
        if (!cancelled) setError(true);
      }
    }
    void draw();
    return () => { cancelled = true; task?.cancel(); };
  }, [pdf, index, width, measure, attempt]);

  useEffect(() => {
    const node = surface.current!;
    return () => {
      node.replaceChildren();
      loadedPage.current?.cleanup();
    };
  }, []);

  return (
    <section className={styles.sheet} style={{ top, height, width }} aria-label={"PDF page " + (index + 1)}>
      <div className={styles.surface} ref={surface} />
      {!painted && !error && <span className={styles.placeholder}>Page {index + 1}</span>}
      {error && (
        <div className={styles.problem}>
          <p>Couldn’t display page {index + 1}.</p>
          <div>
            <button type="button" onClick={() => { setError(false); setAttempt(n => n + 1); }}>Retry</button>
            <a href={url} target="_blank" rel="noopener noreferrer">Open original</a>
          </div>
        </div>
      )}
    </section>
  );
});
