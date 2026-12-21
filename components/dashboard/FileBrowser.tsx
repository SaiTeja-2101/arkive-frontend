"use client";

import { useState, type ReactNode } from "react";
import { Download, FileText, Folder, LayoutGrid, List } from "lucide-react";
import { UploadRow } from "./UploadSheet";
import { cn } from "@/lib/utils";
import {
  type FileItem,
  type FileKind,
  type UploadJob,
} from "./data";
import type { BackendCollectionSummary } from "@/lib/api";
import { SelectCheck } from "./FileSelection";
import { FileActionsMenu } from "./FileActionsMenu";

export const COLLECTION_HINTS: Record<string, string> = {
  resumes: "CVs, resumes, cover letters",
  invoices: "bills, receipts, statements",
  notes: "class & study notes",
  papers: "essays, articles, research",
  screenshots: "photos, screenshots, figures",
  contracts: "agreements & legal docs",
  code: "source code & READMEs",
  other: "everything else",
};

// All 8 auto-categories in the order we want to display them when populated
// counts are tied. Non-empty collections still sort to the front by count.
export const ALL_AUTO_SLUGS: Array<{ slug: string; name: string }> = [
  { slug: "resumes", name: "Resumes" },
  { slug: "notes", name: "Notes" },
  { slug: "papers", name: "Papers" },
  { slug: "invoices", name: "Invoices" },
  { slug: "code", name: "Code" },
  { slug: "contracts", name: "Contracts" },
  { slug: "screenshots", name: "Images" },
  { slug: "other", name: "Other" },
];


/* -------------------------------------------------------------------------- */
/* File type tile                                                              */
/* -------------------------------------------------------------------------- */
const KIND_TONE: Record<FileKind, string> = {
  PDF: "text-fg",
  MD: "text-accent",
  DOCX: "text-fg",
  PNG: "text-muted",
  FIG: "text-fg",
  MP3: "text-muted",
  MP4: "text-muted",
  TXT: "text-muted",
  XLSX: "text-fg",
};

export function FileTile({
  kind,
  size = 40,
  thumbUrl,
}: {
  kind: FileKind;
  size?: number;
  /** When set (image files), render the real thumbnail instead of the kind chip. */
  thumbUrl?: string | null;
}) {
  if (thumbUrl) {
    return (
      <span
        aria-hidden
        className="block shrink-0 overflow-hidden rounded-md border border-line bg-card"
        style={{ width: size, height: size }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={thumbUrl}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
        />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "grid shrink-0 place-items-center rounded-md border border-line bg-card",
        "font-mono text-[11px] font-medium tracking-tight",
        KIND_TONE[kind],
      )}
      style={{ width: size, height: size }}
    >
      {kind}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* View toggle                                                                 */
/* -------------------------------------------------------------------------- */
type View = "list" | "grid";

function ViewToggle({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  return (
    <div role="group" aria-label="Recent files layout" className="flex items-center gap-1">
      {([["list", List, "List view"], ["grid", LayoutGrid, "Grid view"]] as const).map(([value, Icon, label]) => (
        <button key={value} type="button" aria-label={label} title={label} aria-pressed={view === value}
          className={cn("workspace-button workspace-icon border", view === value && "workspace-toggle-selected")}
          onClick={() => onChange(value)}>
          <Icon size={16} aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

export function FileRow({ file, onOpen, onDownload, selected, selectionActive, onToggleSelect }: {
  file: FileItem;
  onOpen: () => void;
  onDownload: () => void;
  selected?: boolean;
  selectionActive?: boolean;
  onToggleSelect?: () => void;
}) {
  const type = /\.([a-z\d]{1,8})$/i.exec(file.name)?.[1]?.toUpperCase() ?? "File";
  return (
    <li className={cn("flex min-h-14 min-w-0 items-center gap-1 px-2 transition-colors duration-150 first:rounded-t-lg last:rounded-b-lg hover:bg-card sm:gap-3 sm:px-4", selected && "bg-card")}>
      {onToggleSelect && <SelectCheck name={file.name} checked={Boolean(selected)} onToggle={onToggleSelect} />}
      <button type="button" aria-label={`${selectionActive ? "Select or deselect" : "Open"} ${file.name}`}
        onClick={selectionActive && onToggleSelect ? onToggleSelect : onOpen}
        className="flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-md text-left">
        <FileTile kind={file.kind} thumbUrl={file.thumbUrl} size={30} />
        <span className="min-w-0 flex-1">
          <span title={file.name} className="block truncate text-sm font-medium text-heading">{file.name}</span>
          <span className="workspace-meta block truncate">{[type, file.size, file.collection].filter(Boolean).join(" · ")}</span>
        </span>
        <span className="workspace-meta hidden shrink-0 sm:inline" title={file.opened}>{file.opened}</span>
      </button>
      <button type="button" aria-label={`Download ${file.name}`} title="Download"
        className="workspace-button workspace-icon hidden sm:inline-flex" onClick={onDownload}>
        <Download size={16} aria-hidden="true" />
      </button>
      <FileActionsMenu file={file} />
    </li>
  );
}

export function FileCard({
  file,
  onOpen,
  selected,
  selectionActive,
  onToggleSelect,
}: {
  file: FileItem;
  onOpen: () => void;
  /** Selection wiring (multi-select). When `onToggleSelect` is set, the card is selectable. */
  selected?: boolean;
  selectionActive?: boolean;
  onToggleSelect?: () => void;
}) {
  return (
    <div className={cn("workspace-panel relative flex h-full min-w-0 flex-col p-3 transition-colors duration-150 hover:bg-card", selected && "workspace-grid-selected")}>
      <div className="flex items-start justify-between gap-2">
        <FileTile kind={file.kind} size={34} thumbUrl={file.thumbUrl} />
        <div className="flex items-center gap-1">
          {onToggleSelect && <SelectCheck name={file.name} checked={Boolean(selected)} onToggle={onToggleSelect} />}
          <FileActionsMenu file={file} compact />
        </div>
      </div>
      <button type="button" title={file.name} aria-label={`${selectionActive ? "Select or deselect" : "Open"} ${file.name}`}
        onClick={selectionActive && onToggleSelect ? onToggleSelect : onOpen}
        className="mt-2 flex min-h-12 min-w-0 flex-1 flex-col justify-center rounded-md text-left">
        <span className="line-clamp-2 max-w-full wrap-anywhere text-sm font-medium text-heading">{file.name}</span>
        <span className="workspace-meta mt-1 max-w-full truncate">{[file.size, file.collection].filter(Boolean).join(" · ")}</span>
      </button>
      <div className="workspace-meta mt-2 flex min-w-0 items-center justify-between gap-2 border-t border-line pt-2">
        <span className="shrink-0">{file.opened}</span>
        {file.tags?.[0] && <span className="truncate rounded border border-line px-1.5">{file.tags[0]}</span>}
      </div>
    </div>
  );
}

export function FileBrowser({
  files, uploads, collections, onCancelUpload, onRetryUpload, onReplaceUpload,
  onOpenFile, onDownloadFile, onOpenCollection, onSeeAllCollections, afterUploads,
}: {
  files: FileItem[];
  uploads: UploadJob[];
  collections: BackendCollectionSummary[];
  onCancelUpload: (id: string) => void;
  onRetryUpload: (id: string) => void;
  onReplaceUpload: (id: string, file: File) => void;
  onOpenFile: (file: FileItem) => void;
  onDownloadFile: (file: FileItem) => void;
  onOpenCollection: (id: string) => void;
  onSeeAllCollections: () => void;
  afterUploads: ReactNode;
}) {
  const [view, setView] = useState<View>("list");
  const recent = files.slice(0, view === "list" ? 7 : 8);
  const activeUploads = [...uploads].sort((a, b) => b.addedAt - a.addedAt);
  const visibleCollections = [...collections].sort((a, b) => b.fileCount - a.fileCount || a.name.localeCompare(b.name)).slice(0, 8);

  return (
    <>
      <section aria-labelledby="recent-files-heading" className="mt-8">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 id="recent-files-heading" className="workspace-section-title">Recent files</h2>
          {recent.length > 0 && <ViewToggle view={view} onChange={setView} />}
        </div>
        {recent.length === 0 ? (
          <div className="workspace-panel flex items-center gap-4 p-4 sm:p-6">
            <span className="grid size-9 shrink-0 place-items-center rounded-md border border-line bg-card text-muted">
              <FileText size={17} aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold text-heading">No files yet</p>
              <p className="mt-1 text-muted">Upload a file to start building your library.</p>
            </div>
          </div>
        ) : view === "list" ? (
          <div className="workspace-panel">
            <div aria-hidden="true" className="workspace-meta hidden grid-cols-[minmax(0,1fr)_72px_80px_112px_36px] items-center gap-3 border-b border-line px-4 py-2.5 font-medium sm:grid">
              <span>Name</span><span>Type</span><span>Size</span><span>Activity</span>
            </div>
            <ul className="divide-y divide-line">
              {recent.map((file) => {
                const type = /\.([a-z\d]{1,8})$/i.exec(file.name)?.[1]?.toUpperCase() ?? "File";
                return (
                  <li key={file.id} className="flex min-h-12 items-center gap-1 px-2 first:rounded-t-lg last:rounded-b-lg hover:bg-card sm:gap-3 sm:px-4">
                    <button type="button" aria-label={`Open ${file.name}`} onClick={() => onOpenFile(file)}
                      className="grid min-h-12 min-w-0 flex-1 grid-cols-[minmax(0,1fr)] items-center gap-3 rounded-md text-left sm:grid-cols-[minmax(0,1fr)_72px_80px_112px]">
                      <span className="flex min-w-0 items-center gap-3">
                        <FileText size={16} className="shrink-0 text-muted" aria-hidden="true" />
                        <span className="min-w-0">
                          <span title={file.name} className="block truncate text-[13px] font-medium text-heading">{file.name}</span>
                          <span className="workspace-meta block truncate sm:hidden">{[type, file.size, file.opened].filter(Boolean).join(" · ")}</span>
                        </span>
                      </span>
                      <span className="workspace-meta hidden sm:block">{type}</span>
                      <span className="workspace-meta hidden tabular-nums sm:block">{file.size}</span>
                      <span className="workspace-meta hidden truncate sm:block" title={file.opened}>{file.opened}</span>
                    </button>
                    <button type="button" className="workspace-button workspace-icon" aria-label={`Download ${file.name}`}
                      title="Download" onClick={() => onDownloadFile(file)}>
                      <Download size={16} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : (
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
            {recent.map((file) => (
              <li key={file.id}><FileCard file={file} onOpen={() => onOpenFile(file)} /></li>
            ))}
          </ul>
        )}
      </section>
      {activeUploads.length > 0 && (
        <section aria-labelledby="active-uploads-heading" className="mt-8">
          <h2 id="active-uploads-heading" className="workspace-section-title mb-3">Upload activity</h2>
          <ul className="workspace-panel divide-y divide-line px-2">
            {activeUploads.map((job) => <UploadRow key={job.id} job={job} onCancel={onCancelUpload}
              onRetry={onRetryUpload} onReplace={onReplaceUpload} />)}
          </ul>
        </section>
      )}
      {afterUploads}
      {visibleCollections.length > 0 && (
        <section aria-labelledby="home-collections-heading" className="mt-8">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 id="home-collections-heading" className="workspace-section-title">Collections</h2>
            <button type="button" className="workspace-button workspace-quiet workspace-link" onClick={onSeeAllCollections}>View all</button>
          </div>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
            {visibleCollections.map((collection) => (
              <button key={collection.id} type="button" onClick={() => onOpenCollection(collection.id)}
                className="workspace-panel flex items-center gap-3 p-3 text-left transition-colors duration-150 hover:bg-card sm:p-4">
                <Folder size={17} className="shrink-0 text-muted" aria-hidden="true" />
                <span className="min-w-0">
                  <span title={collection.name} className="block truncate text-[13px] font-semibold text-heading">{collection.name}</span>
                  <span className="workspace-meta mt-0.5 block">{collection.fileCount} {collection.fileCount === 1 ? "file" : "files"}</span>
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

export default FileBrowser;
