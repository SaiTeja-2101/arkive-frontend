import {
  ARCHIVE_ENTRIES, decodePreviewText, isDocx, type ArchiveEntry, type PreviewData, type PreviewKind,
} from "@/lib/preview-formats";

import type { WordPreviewData } from "./word-preview";

export type BufferedPreviewData = PreviewData | WordPreviewData;

const MIB = 1024 * 1024;
const BYTE_LIMITS = { pdf: 40 * MIB, sheet: 12 * MIB, document: 16 * MIB, archive: 24 * MIB, markdown: 512 * 1024, text: MIB };
type BufferedKind = keyof typeof BYTE_LIMITS;

export function isBufferedPreview(kind: PreviewKind): kind is BufferedKind {
  return Object.hasOwn(BYTE_LIMITS, kind);
}

export function canBufferPreview(kind: BufferedKind, size: number): boolean {
  return size <= BYTE_LIMITS[kind];
}

// The stored size provides an early check. The reader enforces the same cap
// against the response itself, even when Content-Length is absent.
async function readPreviewBytes(url: string, kind: BufferedKind, signal: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  const limit = BYTE_LIMITS[kind];
  const response = await fetch(url, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
  if (!response.ok || !response.body) throw new Error("Couldn’t read this file from storage.");
  if (Number(response.headers.get("Content-Length")) > limit) {
    await response.body.cancel();
    throw new Error("This file exceeds the preview size limit.");
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        throw new Error("This file exceeds the preview size limit.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

function readWorkbook(buffer: ArrayBuffer, file: { name: string; mime: string }, signal: AbortSignal): Promise<PreviewData> {
  signal.throwIfAborted();
  const tsv = /\.tsv$/i.test(file.name) || file.mime.startsWith("text/tab-separated-values");
  const csv = /\.csv$/i.test(file.name) || file.mime.startsWith("text/csv");
  const delimiter = tsv ? "\t" : csv ? "," : null;

  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL("./workbook-preview.worker.ts", import.meta.url), { type: "module" });
    const abort = () => finish(null);
    const timeout = window.setTimeout(() => finish(null), 8_000);
    function finish(data: PreviewData | null) {
      window.clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
      worker.terminate();
      if (data) resolve(data);
      else reject(new Error("Couldn’t read this spreadsheet. It may be protected, damaged, or too large to preview."));
    }
    signal.addEventListener("abort", abort, { once: true });
    worker.onmessage = ({ data }: MessageEvent<PreviewData | null>) => finish(data);
    worker.onerror = () => finish(null);
    worker.postMessage({ buffer, delimiter }, [buffer]);
  });
}

async function readPackage(bytes: Uint8Array, archive: boolean): Promise<PreviewData> {
  const { unzipSync } = await import("fflate");
  const entries: ArchiveEntry[] = [];
  let partCount = 0;
  let expandedSize = 0;
  let limited = false;

  const files = unzipSync(bytes, {
    filter(entry) {
      if (archive) {
        if (entries.length < ARCHIVE_ENTRIES) entries.push({ name: entry.name, size: entry.originalSize });
        else limited = true;
        return false;
      }
      if (!/^(word\/document\.xml|content\.xml|ppt\/slides\/slide\d+\.xml)$/.test(entry.name)) return false;
      partCount += 1;
      expandedSize += entry.originalSize;
      if (partCount > 30 || entry.originalSize > MIB || expandedSize > 3 * MIB) {
        limited = true;
        return false;
      }
      return true;
    },
  });
  if (archive) return { kind: "archive", entries, limited };

  const parts = Object.entries(files).sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true })).map(([path, source]) => {
    const text = decodePreviewText(source);
    if (/<!DOCTYPE/i.test(text)) throw new Error("Couldn’t read this document.");
    const xml = new DOMParser().parseFromString(text, "application/xml");
    if (xml.querySelector("parsererror")) throw new Error("Couldn’t read this document.");
    const slide = path.match(/slide(\d+)\.xml$/)?.[1];
    const nodes = [...xml.getElementsByTagNameNS("*", "p")];
    if (path === "content.xml") {
      nodes.push(...xml.getElementsByTagNameNS("*", "h"));
      nodes.sort((a, b) => a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1);
    }
    if (nodes.length > 1000) limited = true;
    const paragraphs = nodes.slice(0, 1000).map((node) => {
      if (path === "content.xml") return node.textContent?.slice(0, 4000) ?? "";
      if (path === "word/document.xml") {
        return Array.from(node.getElementsByTagNameNS(node.namespaceURI, "*"), (part) => {
          if (part.localName === "t") return part.textContent;
          if (part.localName === "tab" || part.localName === "ptab") return "\t";
          if (part.localName === "br" || part.localName === "cr") return "\n";
          return "";
        }).join("").slice(0, 4000);
      }
      return [...node.getElementsByTagNameNS("*", "t")].map((part) => part.textContent).join("").slice(0, 4000);
    }).filter((paragraph) => paragraph.trim());
    return { title: slide ? `Slide ${slide}` : "", paragraphs };
  });
  if (!parts.length) throw new Error("Couldn’t read this document. It may be protected or exceed the preview limits.");
  return { kind: "document", parts, limited };
}

export async function loadBufferedPreview(
  kind: BufferedKind,
  file: { name: string; mime: string; size: number },
  url: string,
  signal: AbortSignal,
): Promise<BufferedPreviewData | { kind: "pdf"; blob: Blob }> {
  if (!canBufferPreview(kind, file.size)) throw new Error("This file exceeds the preview size limit.");
  const bytes = await readPreviewBytes(url, kind, signal);
  switch (kind) {
    case "pdf": {
      const header = new TextDecoder().decode(bytes.subarray(0, 1024));
      if (!header.includes("%PDF-")) throw new Error("This file couldn’t be read as a PDF.");
      return { kind: "pdf", blob: new Blob([bytes], { type: "application/pdf" }) };
    }
    case "sheet":
      return readWorkbook(bytes.buffer, file, signal);
    case "document":
      if (isDocx(file)) {
        const { readWordPreview } = await import("./word-preview");
        return readWordPreview(bytes, signal);
      }
      return readPackage(bytes, false);
    case "archive":
      return readPackage(bytes, true);
    default:
      return { kind: "source", text: decodePreviewText(bytes) };
  }
}
