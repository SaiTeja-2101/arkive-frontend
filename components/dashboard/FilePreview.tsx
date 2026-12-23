"use client";

import { Fragment, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Archive, FileText, RefreshCw } from "lucide-react";
import { getFileDownloadUrl, type BackendFile } from "@/lib/api";
import { getPreviewKind, isDocx, type PreviewData } from "@/lib/preview-formats";
import { cn } from "@/lib/utils";
import { formatBytes } from "./data";
import { canBufferPreview, isBufferedPreview, loadBufferedPreview, type BufferedPreviewData } from "./load-file-preview";
import { WordDocumentPreview } from "./WordDocumentPreview";
import { Spinner } from "./Spinner";
import { WordIndexStatus } from "./WordIndexStatus";
import { TextIndexStatus } from "./TextIndexStatus";
import { MediaPreviewPlayer } from "./MediaPreviewPlayer";

const MarkdownFilePreview = dynamic(() => import("./MarkdownFilePreview"), { loading: () => <PreviewLoading /> });

type PreviewState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "url"; url: string }
  | { status: "data"; data: BufferedPreviewData };

export function FilePreview({ file }: { file: BackendFile }) {
  const showWordIndex = isDocx(file) && file.extractedText === null && file.status !== "uploaded";
  const showImageIndex = file.mime.startsWith("image/") && file.imageTextStatus !== undefined && file.status !== "uploaded";
  return (
    <Fragment key={file.id}>
      {showWordIndex && <WordIndexStatus file={file} />}
      {showImageIndex && <TextIndexStatus file={file} kind="image" />}
      <FilePreviewContent file={file} />
    </Fragment>
  );
}

export function FilePreviewContent({ file, signedUrl, onReload }: {
  file: Pick<BackendFile, "id" | "mime" | "name" | "size" | "extractedText">;
  signedUrl?: string;
  onReload?: () => void;
}) {
  const { id, mime, name, size } = file;
  const kind = getPreviewKind(file);
  const [state, setState] = useState<PreviewState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (kind === "unsupported" || kind === "extracted") return;
    if (isBufferedPreview(kind) && !canBufferPreview(kind, size)) return;
    if (kind === "pdf" && navigator.pdfViewerEnabled === false) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(30_000)]);
    let objectUrl: string | null = null;
    async function load() {
      try {
        const url = signedUrl ?? await getFileDownloadUrl(id, false, signal);
        signal.throwIfAborted();
        if (!isBufferedPreview(kind)) {
          setState({ status: "url", url });
          return;
        }

        const data = await loadBufferedPreview(kind, { mime, name, size }, url, signal);
        signal.throwIfAborted();
        if (data.kind === "pdf") {
          objectUrl = URL.createObjectURL(data.blob);
          setState({ status: "url", url: objectUrl });
        } else {
          setState({ status: "data", data });
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = signal.aborted ? "The preview took too long to load."
          : error instanceof Error && (error.message.startsWith("This file") || error.message.startsWith("Couldn’t read"))
            ? error.message : "The preview couldn’t be loaded.";
        setState({ status: "error", message });
      }
    }
    void load();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attempt, id, kind, mime, name, size, signedUrl]);

  const retry = () => {
    setState({ status: "loading" });
    setAttempt((value) => value + 1);
  };
  const browserPreviewError = () => setState({ status: "error", message: "Your browser couldn’t open this format or the preview link expired." });

  if (kind === "unsupported") return <PreviewMessage message="Inline preview isn’t available for this format." />;
  if (kind === "extracted") return <TextPreview text={file.extractedText ?? ""} label="Extracted text" />;
  const overLimit = isBufferedPreview(kind) && !canBufferPreview(kind, size);
  if ((signedUrl || isDocx(file)) && file.extractedText?.trim() && (overLimit || state.status === "error")) {
    return <TextPreview text={file.extractedText} label={isDocx(file) ? "Extracted Word text" : "Extracted text"} />;
  }
  if (overLimit) return <PreviewMessage message="This file exceeds the preview size limit." />;
  if (kind === "pdf" && typeof navigator !== "undefined" && navigator.pdfViewerEnabled === false) return <PreviewMessage message="This browser doesn’t have an inline PDF viewer." />;
  if (state.status === "loading") return <PreviewLoading />;
  if (state.status === "error") return <PreviewMessage message={state.message} onRetry={onReload ?? retry} />;

  if (state.status === "data") {
    const { data } = state;
    if (data.kind === "workbook") return <WorkbookPreview data={data} />;
    if (data.kind === "archive") return <ArchivePreview data={data} />;
    if (data.kind === "document") return <DocumentPreview data={data} />;
    if (data.kind === "word") return <WordDocumentPreview data={data} />;
    if (!data.text.trim()) return <PreviewMessage message="This file is empty." showDownload={false} />;
    if (kind === "markdown") return <MarkdownPreview text={data.text} />;
    return <TextPreview text={data.text} label="Text" />;
  }

  const { url } = state;
  if (kind === "pdf") {
    return <iframe src={`${url}#view=FitH`} title={name} className="block h-full min-h-[240px] w-full border-0 bg-card" />;
  }
  if (kind === "image") {
    return (
      <div className="grid min-h-full place-items-center p-4 sm:p-8">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url} alt={name} referrerPolicy="no-referrer" onError={browserPreviewError}
          className="workspace-preview-image max-h-[68dvh] w-auto max-w-full rounded-sm object-contain shadow-[0_24px_60px_-30px_rgba(0,0,0,0.65)]"
        />
      </div>
    );
  }
  if (kind !== "audio" && kind !== "video") return <PreviewMessage message="Inline preview isn’t available for this format." />;
  const transcript = file.extractedText?.trim();
  return (
    <div className={cn("mx-auto flex min-h-full w-full max-w-5xl flex-col justify-center gap-6 p-4 sm:p-7", transcript && "justify-start", kind === "video" && "h-full min-h-[17rem] justify-start [container-type:size]")}>
      <MediaPreviewPlayer kind={kind} url={url} name={name} onError={browserPreviewError} />
      {transcript && <TextPreview text={transcript} label="Transcript" />}
    </div>
  );
}

export function PreviewLoading() {
  return (
    <div role="status" className="grid min-h-full place-content-center justify-items-center gap-3 p-8 text-sm text-muted">
      <Spinner size={24} />
      Loading preview…
    </div>
  );
}

export function PreviewMessage({ message, onRetry, showDownload = true }: {
  message: string; onRetry?: () => void; showDownload?: boolean;
}) {
  return (
    <div className="grid min-h-full place-content-center justify-items-center gap-3 px-6 py-10 text-center">
      <span className="grid size-12 place-items-center rounded-xl border border-line bg-surface text-accent">
        <FileText size={21} strokeWidth={1.5} aria-hidden="true" />
      </span>
      <p role="status" className="max-w-xs text-sm font-medium leading-relaxed text-heading">{message}</p>
      {showDownload && <p className="text-sm text-fg">Download the original to open it on your device.</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-1 inline-flex items-center gap-2 rounded-md border border-line bg-surface px-3 py-2 text-xs font-medium text-heading hover:border-line-strong focus-visible:outline-2 focus-visible:outline-accent">
          <RefreshCw size={14} aria-hidden="true" /> Retry preview
        </button>
      )}
    </div>
  );
}

function TextPreview({ text, label }: { text: string; label: string }) {
  return (
    <section className="mx-auto w-full max-w-4xl px-4 py-5 sm:px-8 sm:py-8">
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <h3 className="border-b border-line bg-card/70 px-4 py-2.5 font-body text-xs font-medium text-fg">{label}</h3>
        <pre className="whitespace-pre-wrap wrap-anywhere px-4 py-5 font-mono text-[13px] leading-[1.75] text-heading sm:px-6">{text}</pre>
      </div>
    </section>
  );
}

function MarkdownPreview({ text }: { text: string }) {
  const [raw, setRaw] = useState(false);
  return (
    <div className="min-h-full">
      <div className="sticky top-0 z-10 flex justify-center border-b border-line bg-surface/95 p-2">
        <div className="inline-flex rounded-lg border border-line bg-card p-0.5" aria-label="Markdown view" role="group">
          {[false, true].map((value) => (
            <button key={String(value)} type="button" onClick={() => setRaw(value)} aria-pressed={raw === value}
              className={cn("rounded-md px-3 py-1 text-xs font-medium text-muted focus-visible:outline-2 focus-visible:outline-accent", raw === value && "bg-surface text-heading shadow-sm")}>
              {value ? "Source" : "Preview"}
            </button>
          ))}
        </div>
      </div>
      {raw ? <TextPreview text={text} label="Markdown source" /> : <MarkdownFilePreview text={text} />}
    </div>
  );
}

function columnName(index: number): string {
  let label = "";
  for (let column = index + 1; column > 0; column = Math.floor((column - 1) / 26)) {
    label = String.fromCharCode(65 + (column - 1) % 26) + label;
  }
  return label;
}

function WorkbookPreview({ data }: { data: Extract<PreviewData, { kind: "workbook" }> }) {
  const [active, setActive] = useState(0);
  const sheet = data.sheets[active];
  if (!sheet) return <PreviewMessage message="No readable sheets were found." />;
  return (
    <section className="flex h-full flex-col bg-surface">
      {data.sheets.length > 1 && (
        <div role="group" aria-label="Sheets" className="flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-card/70 px-2 pt-2 sm:px-4">
          {data.sheets.map(({ name }, index) => (
            <button key={name} type="button" aria-pressed={active === index} onClick={() => setActive(index)}
              className={cn("max-w-48 shrink-0 truncate rounded-t-md border border-transparent px-3 py-2 text-xs font-medium text-muted hover:text-heading focus-visible:outline-2 focus-visible:outline-accent", active === index && "border-line border-b-transparent bg-surface text-heading")}>
              {name}
            </button>
          ))}
        </div>
      )}
      <div key={active} role="region" tabIndex={0} aria-label={`${sheet.name} cells`}
        className="min-h-0 flex-1 overflow-auto bg-bg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent">
        {sheet.rows.length === 0 ? <PreviewMessage message="This sheet is empty." showDownload={false} /> : (
          <table className="w-max min-w-full border-separate border-spacing-0 bg-surface text-left font-body text-[13px] tabular-nums text-heading">
            <thead className="sticky top-0 z-20 bg-card text-center font-mono text-xs text-muted">
              <tr>
                <th scope="col" aria-label="Row numbers" className="sticky left-0 z-10 w-12 min-w-12 border-b border-r border-line bg-card p-2" />
                {sheet.rows[0].map((_, index) => (
                  <th scope="col" key={index} className="min-w-24 border-b border-r border-line px-3 py-2 font-medium">{columnName(sheet.startColumn + index)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sheet.rows.map((row, rowIndex) => (
                <tr key={rowIndex} className="hover:bg-accent-subtle">
                  <th scope="row" className="sticky left-0 w-12 min-w-12 border-b border-r border-line bg-card px-2 py-2 text-center font-mono text-xs font-medium text-muted">{sheet.startRow + rowIndex + 1}</th>
                  {row.map((value, index) => (
                    <td key={index} title={value} className="min-w-24 max-w-72 truncate border-b border-r border-line px-3 py-2">{value}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <p className="shrink-0 border-t border-line bg-surface px-3 py-2 text-xs text-fg sm:px-4">
        {sheet.rows.length} rows · {sheet.rows[0]?.length ?? 0} columns
        {(sheet.limited || data.limited) && " shown · Download for the full workbook"}
      </p>
    </section>
  );
}

function ArchivePreview({ data }: { data: Extract<PreviewData, { kind: "archive" }> }) {
  if (data.entries.length === 0) return <PreviewMessage message="This archive is empty." showDownload={false} />;
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-8">
      <div className="overflow-hidden rounded-lg border border-line bg-surface">
        <div className="flex items-center gap-2 border-b border-line bg-card px-4 py-3 text-sm font-medium text-heading">
          <Archive size={16} className="text-accent" aria-hidden="true" /> Archive contents
        </div>
        <ul className="divide-y divide-line">
          {data.entries.map(({ name, size }, index) => (
            <li key={index} className="flex min-w-0 items-baseline gap-3 px-4 py-2.5 font-mono text-xs">
              <span className="min-w-0 flex-1 break-all text-heading">{name}</span>
              <span className="shrink-0 text-muted">{name.endsWith("/") ? "Folder" : formatBytes(size)}</span>
            </li>
          ))}
        </ul>
        {data.limited && <p className="border-t border-line px-4 py-3 text-xs text-muted">Showing the first {data.entries.length} entries.</p>}
      </div>
    </div>
  );
}

function DocumentPreview({ data }: { data: Extract<PreviewData, { kind: "document" }> }) {
  return (
    <article className="mx-auto my-4 max-w-[76ch] bg-surface px-6 py-6 text-[15px] leading-[1.8] text-heading sm:my-7 sm:rounded-lg sm:border sm:border-line sm:px-10 sm:py-9">
      <p className="mb-5 border-b border-line pb-3 text-xs text-muted">Text preview{data.limited ? " · Partial content" : ""}</p>
      {data.parts.map(({ title, paragraphs }, index) => (
        <section key={index} className="mb-5 break-words last:mb-0">
          {title && <h3 className="mb-2 text-sm font-semibold text-accent">{title}</h3>}
          {paragraphs.length === 0 ? <p className="text-sm text-muted">No readable text.</p>
            : paragraphs.map((paragraph, paragraphIndex) => <p key={paragraphIndex} className="mb-3 whitespace-pre-wrap">{paragraph}</p>)}
        </section>
      ))}
    </article>
  );
}
