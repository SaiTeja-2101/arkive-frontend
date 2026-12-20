export type PreviewKind =
  | "pdf" | "image" | "audio" | "video" | "markdown" | "text"
  | "sheet" | "document" | "archive" | "extracted" | "unsupported";

const FORMATS: Record<string, PreviewKind> = {};

for (const [kind, extensions] of [
  ["pdf", "pdf"],
  ["image", "jpg jpeg png gif webp avif bmp ico svg apng tif tiff heic heif"],
  ["audio", "mp3 m4a aac wav flac ogg oga opus aiff aif wma"],
  ["video", "mp4 m4v webm mov mkv avi mpg mpeg ogv wmv 3gp"],
  ["markdown", "md markdown mdx"],
  ["sheet", "csv tsv xlsx xls xlsm xlsb ods"],
  ["document", "docx docm pptx pptm odt odp"],
  ["archive", "zip"],
  ["text", "txt text log ini conf cfg env toml yaml yml json jsonl ndjson xml html htm css scss js jsx ts tsx py sql rtf rst sh bash ps1 bat c cpp h hpp rs go java cs rb php vue svelte swift kt r ipynb vtt srt"],
] as const) {
  for (const extension of extensions.split(" ")) FORMATS[extension] = kind;
}

export function isDocx(file: { name: string; mime: string }): boolean {
  return /\.docx$/i.test(file.name) ||
    file.mime.toLowerCase().split(";")[0].trim() === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
}

export function getPreviewKind(file: { name: string; mime: string; extractedText: string | null }): PreviewKind {
  const mime = file.mime.toLowerCase().split(";")[0].trim();
  const extension = file.name.includes(".") ? file.name.split(".").pop()!.toLowerCase() : "";
  if (isDocx(file)) return "document";
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  if (Object.hasOwn(FORMATS, extension)) return FORMATS[extension];
  if (mime === "text/csv" || mime === "text/tab-separated-values" || mime.includes("spreadsheet") || mime === "application/vnd.ms-excel") return "sheet";
  if (mime.includes("wordprocessingml") || mime.includes("presentationml") || /^application\/vnd\.oasis\.opendocument\.(text|presentation)$/.test(mime)) return "document";
  if (mime === "text/markdown") return "markdown";
  if (mime === "application/zip" || mime === "application/x-zip-compressed") return "archive";
  if (mime.startsWith("text/") || /^application\/(json|xml|javascript)$/.test(mime)) return "text";
  return file.extractedText?.trim() ? "extracted" : "unsupported";
}

type Sheet = { name: string; startColumn: number; startRow: number; rows: string[][]; limited: boolean };
type DocumentPart = { title: string; paragraphs: string[] };
export type ArchiveEntry = { name: string; size: number };

export type PreviewData =
  | { kind: "source"; text: string }
  | { kind: "workbook"; sheets: Sheet[]; limited: boolean }
  | { kind: "document"; parts: DocumentPart[]; limited: boolean }
  | { kind: "archive"; entries: ArchiveEntry[]; limited: boolean };

export const TABLE_ROWS = 150;
export const TABLE_COLUMNS = 30;
export const WORKBOOK_SHEETS = 20;
export const ARCHIVE_ENTRIES = 250;

export function decodePreviewText(bytes: Uint8Array): string {
  const utf16 = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le"
    : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : null;
  if (!utf16 && bytes.includes(0)) throw new Error("This file doesn’t contain readable text.");
  return new TextDecoder(utf16 ?? "utf-8").decode(bytes);
}
