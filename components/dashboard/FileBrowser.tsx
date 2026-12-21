"use client";

import Link from "next/link";
import { useState } from "react";
import { useLocalStorageState } from "@/lib/use-local-storage-state";
import { FileGlyph } from "./FileGlyph";
import { ArrowRight, ChevronRight, Download, FileUp, LayoutGrid, List } from "lucide-react";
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
export function FileTile({ kind, size = 40, thumbUrl }: {
  kind: FileKind;
  size?: number;
  thumbUrl?: string | null;
}) {
  return <FileGlyph name={"file." + kind} size={size} thumbUrl={thumbUrl} />;
}

/* -------------------------------------------------------------------------- */
/* View toggle                                                                 */
/* -------------------------------------------------------------------------- */
type View = "list" | "grid";

function ViewToggle({ view, onChange }: { view: View; onChange: (view: View) => void }) {
  return (
    <div role="group" aria-label="Recent files layout" className="home-layout-switch flex items-center">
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
        <FileGlyph name={file.name} mime={file.mime} thumbUrl={file.thumbUrl} size={30} />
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

function CardPreview({ file }: { file: FileItem }) {
  const [failed, setFailed] = useState<string>();
  const excerpt = file.preview?.replace(/^#{1,6}\s+/, "");
  return (
    <span aria-hidden="true" className="home-card-preview">
      {file.thumbUrl && file.thumbUrl !== failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={file.thumbUrl} alt="" loading="lazy" className="size-full object-cover object-top"
          onError={() => setFailed(file.thumbUrl!)} />
      ) : excerpt ? (
        <span className="home-card-page">
          <span className="line-clamp-4 whitespace-pre-line wrap-anywhere">{excerpt}</span>
        </span>
      ) : (
        <FileGlyph name={file.name} mime={file.mime} size={42} />
      )}
    </span>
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
    <div className={cn("workspace-panel file-grid-card relative flex h-full min-w-0 flex-col transition-colors duration-150 hover:bg-card", selected && "workspace-grid-selected")}>
      <div className="relative z-10 flex items-center gap-1 px-2 has-[[aria-expanded=true]]:z-30">
        <FileGlyph name={file.name} mime={file.mime} size={20} />
        <span className="workspace-meta min-w-0 flex-1 truncate">{file.size}</span>
        {onToggleSelect && <SelectCheck name={file.name} checked={Boolean(selected)} onToggle={onToggleSelect} />}
        <FileActionsMenu file={file} compact />
      </div>
      <button type="button" title={file.name} aria-label={`${selectionActive ? "Select or deselect" : "Open"} ${file.name}`}
        onClick={selectionActive && onToggleSelect ? onToggleSelect : onOpen}
        className="flex min-w-0 flex-1 flex-col rounded-md px-2 pb-3 text-left after:absolute after:inset-0 after:rounded-lg">
        <CardPreview file={file} />
        <span className="mt-2 line-clamp-2 max-w-full flex-1 wrap-anywhere px-1 text-[13px] font-medium leading-[18px] text-heading">{file.name}</span>
        <span className="workspace-meta mt-1 block max-w-full truncate px-1">{[file.opened, file.collection, file.tags?.[0]].filter(Boolean).join(" · ")}</span>
      </button>
    </div>
  );
}

export function FileBrowser({
  files, uploads, collections, onCancelUpload, onRetryUpload, onReplaceUpload,
  onOpenFile, onDownloadFile, onOpenCollection, onSeeAllCollections, onUpload,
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
  onUpload: () => void;
}) {
  const [view, setView] = useLocalStorageState<View>("arkive.home.layout", "list");
  const recent = files.slice(0, 8);
  const activeUploads = [...uploads].sort((a, b) => b.addedAt - a.addedAt);
  const visibleCollections = [...collections]
    .sort((a, b) => b.fileCount - a.fileCount || a.name.localeCompare(b.name))
    .slice(0, 8);

  return (
    <div className={cn("home-library mt-6 grid items-start gap-6", visibleCollections.length > 0 && "home-library-split")}>
      <div className="min-w-0">
        <section aria-labelledby="recent-files-heading">
          <div className="mb-3 flex min-h-9 items-center justify-between gap-3">
            <h2 id="recent-files-heading" className="workspace-section-title">Recent files</h2>
            {recent.length > 0 && <ViewToggle view={view} onChange={setView} />}
          </div>
          {recent.length === 0 ? (
            <div className="workspace-panel flex flex-col items-center px-4 py-12 text-center">
              <FileUp size={30} strokeWidth={1.5} className="mb-4 text-muted" aria-hidden="true" />
              <p className="workspace-section-title">No files yet</p>
              <p className="mt-1 text-muted">Upload a file to start building your library.</p>
              <button type="button" onClick={onUpload} className="workspace-button mt-4">Choose files</button>
            </div>
          ) : view === "grid" ? (
            <ul className="home-file-grid grid gap-3">
              {recent.map((file) => (
                <li key={file.id} className="min-w-0"><FileCard file={file} onOpen={() => onOpenFile(file)} /></li>
              ))}
            </ul>
          ) : (
            <div className="workspace-panel home-file-list">
              <div aria-hidden="true" className="home-file-header workspace-meta items-center border-b border-line font-medium">
                <span>Name</span><span>Type</span><span>Size</span><span>Last activity</span>
              </div>
              <ul className="divide-y divide-line">
                {recent.map((file) => {
                  const type = /\.([a-z\d]{1,8})$/i.exec(file.name)?.[1]?.toUpperCase() ?? "File";
                  const activity = file.lastOpenedAt ? "Opened" : "Uploaded";
                  return (
                    <li key={file.id} className="home-file-row flex items-center transition-colors duration-150 last:rounded-b-lg">
                      <button type="button" aria-label={`Open ${file.name}`} onClick={() => onOpenFile(file)}
                        className="home-file-open grid min-w-0 flex-1 items-center rounded-md text-left">
                        <span className="flex min-w-0 items-center gap-3">
                          <FileGlyph name={file.name} mime={file.mime} thumbUrl={file.thumbUrl} size={26} />
                          <span className="min-w-0">
                            <span title={file.name} className="block truncate text-[13px] font-medium text-heading">{file.name}</span>
                            <span className="home-file-summary workspace-meta truncate">{[type, file.size, file.opened].filter(Boolean).join(" · ")}</span>
                          </span>
                        </span>
                        <span className="workspace-meta truncate">{type}</span>
                        <span className="workspace-meta truncate tabular-nums">{file.size}</span>
                        <span className="workspace-meta truncate" title={activity + " " + file.opened}>{activity} {file.opened}</span>
                      </button>
                      <button type="button" className="home-download workspace-button workspace-icon" aria-label={`Download ${file.name}`}
                        title="Download" onClick={() => onDownloadFile(file)}>
                        <Download size={16} aria-hidden="true" />
                      </button>
                      <FileActionsMenu file={file} />
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
          {files.length > recent.length && (
            <Link href="/dashboard/recent" className="workspace-button workspace-quiet workspace-link mt-2">
              View all recent files <ArrowRight size={14} aria-hidden="true" />
            </Link>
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
      </div>
      {visibleCollections.length > 0 && (
        <section className="min-w-0" aria-labelledby="home-collections-heading">
          <div className="mb-3 flex min-h-9 items-center justify-between gap-2">
            <h2 id="home-collections-heading" className="workspace-section-title">Collections</h2>
            <button type="button" className="workspace-button workspace-quiet workspace-link" onClick={onSeeAllCollections}>
              View all <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>
          <ul className="workspace-panel divide-y divide-line">
            {visibleCollections.map((collection) => (
              <li key={collection.id}>
                <button type="button" onClick={() => onOpenCollection(collection.id)}
                  className="home-folder flex min-h-[56px] w-full items-center gap-3 rounded-lg px-4 text-left transition-colors duration-150">
                  <svg width="27" height="24" className="shrink-0" aria-hidden="true" viewBox="0 0 28 24">
                    <path fill="var(--accent)" d="M1 4a2 2 0 0 1 2-2h7l3 3h12a2 2 0 0 1 2 2v12H1Z" />
                    <path fill="var(--bg-surface)" d="M3 7h22v9H3Z" />
                    <rect y="9" width="28" height="13" rx="2" fill="currentColor" />
                  </svg>
                  <span title={collection.name} className="flex-1 truncate text-[13px] font-medium text-heading">{collection.name}</span>
                  <span className="workspace-meta shrink-0 tabular-nums">{collection.fileCount} {collection.fileCount === 1 ? "file" : "files"}</span>
                  <ChevronRight size={14} className="shrink-0 text-muted" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default FileBrowser;
