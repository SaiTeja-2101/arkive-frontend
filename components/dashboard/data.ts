import type { BackendFile } from "@/lib/api";

export type FileKind =
  | "PDF"
  | "MD"
  | "DOCX"
  | "PNG"
  | "FIG"
  | "MP3"
  | "MP4"
  | "TXT"
  | "XLSX";

export type FileItem = {
  id: string;
  name: string;
  kind: FileKind;
  size: string;
  opened: string;
  collection?: string;
  autoCollectionId?: string;
  tags?: string[];
  preview?: string;
  // ISO timestamps used to sort "recently opened" (opened-time, falling back to
  // upload-time). `opened` above is the pre-formatted display string.
  lastOpenedAt?: string | null;
  createdAt?: string | null;
  /** Signed thumbnail URL for image files; drives the real-image grid/list tile. */
  thumbUrl?: string | null;
  /** Raw mime, kept so the UI can tell a true image from a kind heuristic. */
  mime?: string;
};

/** Recency key for sorting: last-opened if present, else upload time. */
export function recencyTs(f: FileItem): number {
  const iso = f.lastOpenedAt ?? f.createdAt;
  return iso ? new Date(iso).getTime() : 0;
}

/** Map a backend file row into the UI's FileItem shape (single source of truth). */
export function backendToFileItem(row: BackendFile): FileItem {
  const autoCollection = row.collections?.find((collection) => collection.kind === "auto");
  return {
    id: row.id,
    name: row.name,
    kind: kindForName(row.name),
    size: formatBytes(row.size),
    opened: relativeOpened(row.lastOpenedAt ?? row.createdAt),
    // Real auto-collection membership only. We deliberately do NOT fall back to
    // the filename heuristic here — a committed file that isn't in any
    // collection (e.g. an image with no extractable text) must show no tag
    // rather than a fake "Design"/"Resumes" label. `guessCollection` is reserved
    // for in-flight upload tiles, where there's no server collection yet.
    collection: autoCollection?.name ?? row.collections?.[0]?.name,
    autoCollectionId: autoCollection?.id,
    lastOpenedAt: row.lastOpenedAt ?? null,
    createdAt: row.createdAt ?? null,
    thumbUrl: row.thumbUrl ?? null,
    // Reuse only a small excerpt from the list response. Never serialize the
    // full extracted document into the workspace's client props.
    preview: row.mime?.startsWith("image/") ? undefined : row.extractedText?.slice(0, 220).trim() || undefined,
    mime: row.mime,
  };
}

/** Human "opened" label from an ISO timestamp (e.g. "just now", "3h ago"). */
export function relativeOpened(iso: string | null | undefined): string {
  if (!iso) return "—";
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const day = Math.floor(hr / 24);
  if (day < 7) return `${day}d ago`;
  const wk = Math.floor(day / 7);
  if (wk < 5) return `${wk}w ago`;
  return "a while ago";
}

export type Collection = {
  id: string;
  name: string;
  fileCount: number;
  size: string;
  updated: string;
  hint: string;
  // Stable category slug, used as the React key so a tile keeps its identity
  // when its backing row flips from a placeholder to a real (categorised) one.
  slug?: string;
};

/* -------------------------------------------------------------------------- */
/* Upload lifecycle                                                            */
/* -------------------------------------------------------------------------- */
export type UploadStage = "uploading" | "processing" | "paused" | "ready" | "error";

export type ProcessingStep =
  | "verifying"
  | "organizing"
  | "extracting"
  | "transcribing"
  | "reading"
  | "categorizing"
  | "preview"
  | "duplicates"
  | "done";

export type UploadJob = {
  id: string;
  name: string;
  kind: FileKind;
  size: string;
  bytes: number;
  stage: UploadStage;
  progress: number; // 0–100, only meaningful while uploading
  step?: ProcessingStep;
  message?: string;
  needsFile?: boolean;
  retryable?: boolean;
  searchIndex?: BackendFile["searchIndex"];
  imageTextStatus?: BackendFile["imageTextStatus"];
  collection?: string;
  // Wall-clock timestamp when uploaded; used to display "just now" etc.
  addedAt: number;
};

export const PROCESSING_LABELS: Record<ProcessingStep, string> = {
  verifying: "Checking uploaded file…",
  organizing: "Adding to collection…",
  extracting: "Extracting text…",
  transcribing: "Transcribing audio…",
  reading: "Reading image text…",
  categorizing: "Categorizing…",
  preview: "Generating preview…",
  duplicates: "Detecting duplicates…",
  done: "Ready",
};

export const IMAGE_TEXT_LABELS: Record<NonNullable<BackendFile["imageTextStatus"]>, string> = {
  ready: "Image text is searchable",
  empty: "No readable text found",
  unsupported: "Text recognition isn’t supported for this image format or size",
  unavailable: "Image text recognition is unavailable",
};

const KIND_BY_EXT: Record<string, FileKind> = {
  pdf: "PDF",
  md: "MD",
  txt: "TXT",
  docx: "DOCX",
  doc: "DOCX",
  png: "PNG",
  jpg: "PNG",
  jpeg: "PNG",
  gif: "PNG",
  webp: "PNG",
  fig: "FIG",
  mp3: "MP3",
  wav: "MP3",
  mp4: "MP4",
  mov: "MP4",
  xlsx: "XLSX",
  xls: "XLSX",
  csv: "XLSX",
};

export function kindForName(name: string): FileKind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return KIND_BY_EXT[ext] ?? "TXT";
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/** Pick a plausible auto-categorized collection from a filename. */
export function guessCollection(name: string): string | undefined {
  const lower = name.toLowerCase();
  if (lower.includes("resume") || lower.includes("offer") || lower.includes("internship"))
    return "Internship Prep";
  if (lower.includes("dbms") || lower.includes("er-diagram"))
    return "DBMS Notes";
  if (lower.includes("invoice") || lower.includes("receipt") || lower.includes("stripe"))
    return "Invoices";
  if (lower.includes("screenshot") || lower.includes("portfolio") || lower.endsWith(".fig"))
    return "Design";
  if (lower.includes("notes") || lower.includes("sem")) return "Semester 5";
  return undefined;
}
