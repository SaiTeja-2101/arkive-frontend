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
  tags?: string[];
  preview?: string;
};

export const FILES: FileItem[] = [
  {
    id: "f-01",
    name: "resume-summer-2026.pdf",
    kind: "PDF",
    size: "284 KB",
    opened: "2 hours ago",
    collection: "Internship 2026",
    tags: ["career", "draft"],
    preview: "...led the migration of the legacy ingest pipeline to a streaming-first…",
  },
  {
    id: "f-02",
    name: "operating-systems-notes-sem3.md",
    kind: "MD",
    size: "42 KB",
    opened: "yesterday",
    collection: "Semester 3",
    tags: ["notes", "os"],
    preview: "...scheduling: SJF favors short bursts; RR is fair but adds context-switch overhead…",
  },
  {
    id: "f-03",
    name: "screenshot-2026-04-12-at-3.14.pm.png",
    kind: "PNG",
    size: "1.2 MB",
    opened: "3 days ago",
    tags: ["screenshot"],
  },
  {
    id: "f-04",
    name: "stripe-invoice-april.pdf",
    kind: "PDF",
    size: "98 KB",
    opened: "April 28",
    collection: "Invoices",
    tags: ["finance"],
    preview: "...total billed: $24.00 — period 2026-03-28 to 2026-04-28…",
  },
  {
    id: "f-05",
    name: "dbms-assignment-3-er-diagrams.docx",
    kind: "DOCX",
    size: "1.4 MB",
    opened: "5 days ago",
    collection: "DBMS Notes",
    tags: ["assignment", "sem3"],
    preview: "...weak entities resolve into composite primary keys borrowed from the strong…",
  },
  {
    id: "f-06",
    name: "compiler-design-cheatsheet.md",
    kind: "MD",
    size: "16 KB",
    opened: "6 days ago",
    collection: "Semester 3",
    tags: ["notes", "compilers"],
  },
  {
    id: "f-07",
    name: "internship-offer-letter-signed.pdf",
    kind: "PDF",
    size: "412 KB",
    opened: "April 14",
    collection: "Internship 2026",
    tags: ["career", "signed"],
    preview: "...joining as a Software Engineer Intern starting June 2, 2026…",
  },
  {
    id: "f-08",
    name: "portfolio-hero-v3.fig",
    kind: "FIG",
    size: "8.4 MB",
    opened: "May 4",
    collection: "Design",
    tags: ["portfolio"],
  },
  {
    id: "f-09",
    name: "thesis-draft-chapter-2.docx",
    kind: "DOCX",
    size: "2.1 MB",
    opened: "May 6",
    tags: ["thesis", "draft"],
    preview: "...the proposed retrieval layer outperforms the BM25 baseline by 11.4 points…",
  },
  {
    id: "f-10",
    name: "lecture-recording-distributed-systems.mp3",
    kind: "MP3",
    size: "38 MB",
    opened: "March 22",
    tags: ["lecture", "audio"],
  },
];

export type Collection = {
  id: string;
  name: string;
  fileCount: number;
  size: string;
  updated: string;
  hint: string;
};

export const COLLECTIONS: Collection[] = [
  {
    id: "c-01",
    name: "DBMS Notes",
    fileCount: 18,
    size: "24 MB",
    updated: "updated today",
    hint: "AI grouped from sem 3 coursework",
  },
  {
    id: "c-02",
    name: "Internship 2026",
    fileCount: 7,
    size: "3.1 MB",
    updated: "updated yesterday",
    hint: "resumes, offer letters, prep notes",
  },
  {
    id: "c-03",
    name: "Design Inspiration",
    fileCount: 42,
    size: "186 MB",
    updated: "updated 3d ago",
    hint: "screenshots, references, .fig files",
  },
  {
    id: "c-04",
    name: "Invoices & Receipts",
    fileCount: 12,
    size: "1.8 MB",
    updated: "updated last week",
    hint: "auto-detected from billing PDFs",
  },
];

export type AiSuggestion = {
  id: string;
  kind: "duplicates" | "grouped" | "stale" | "summary";
  title: string;
  detail: string;
  action: string;
};

export const AI_SUGGESTIONS: AiSuggestion[] = [
  {
    id: "s-01",
    kind: "duplicates",
    title: "42 duplicate screenshots detected",
    detail: "Free 1.2 GB",
    action: "Review",
  },
  {
    id: "s-02",
    kind: "grouped",
    title: "AI grouped 18 files into DBMS Notes",
    detail: "From this week",
    action: "View",
  },
  {
    id: "s-03",
    kind: "stale",
    title: "You haven't opened these in 6 months",
    detail: "12 files · 840 MB",
    action: "Archive",
  },
];

export const SEARCH_PLACEHOLDERS = [
  "resume before internship",
  "os notes from semester 3",
  "screenshots from april",
  "the invoice from stripe last month",
  "that paper on diffusion models",
] as const;

export const RECENT_QUERIES = [
  "research papers on diffusion models i read last spring",
  "dbms er diagrams assignment 3",
  "screenshots of design references from arc browser",
] as const;

/* -------------------------------------------------------------------------- */
/* Upload lifecycle                                                            */
/* -------------------------------------------------------------------------- */
export type UploadStage = "uploading" | "processing" | "ready" | "error";

export type ProcessingStep =
  | "extracting"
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
  collection?: string;
  // Wall-clock timestamp when uploaded; used to display "just now" etc.
  addedAt: number;
};

export const PROCESSING_LABELS: Record<ProcessingStep, string> = {
  extracting: "Extracting text…",
  categorizing: "Categorizing…",
  preview: "Generating preview…",
  duplicates: "Detecting duplicates…",
  done: "Ready",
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
