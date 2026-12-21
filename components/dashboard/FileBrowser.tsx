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

function HoverActions({
  file,
  onOpen,
  onDownload,
}: {
  file: FileItem;
  onOpen: () => void;
  onDownload: () => void;
}) {
  const actions = [
    { k: "open", label: "Open", d: "M5 12h14M13 6l6 6-6 6", fn: onOpen },
    {
      k: "download",
      label: "Download",
      d: "M12 4v10m0 0l-4-4m4 4l4-4M5 20h14",
      fn: onDownload,
    },
  ] as const;

  return (
    <div
      className={cn(
        // Always visible on desktop (was hover-only) — these are primary
        // affordances, not easter eggs.
        "ml-2 hidden shrink-0 items-center gap-1 md:inline-flex",
      )}
    >
      {actions.map((a) => (
        <button
          key={a.k}
          type="button"
          aria-label={a.label}
          onClick={(e) => {
            e.stopPropagation();
            a.fn();
          }}
          className={cn(
            "inline-grid h-9 w-9 place-items-center rounded-lg outline-none",
            "border border-transparent text-muted transition-colors duration-200",
            "hover:border-line hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40",
          )}
        >
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d={a.d} />
          </svg>
        </button>
      ))}
      <FileActionsMenu file={file} />
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Static file row                                                             */
/* -------------------------------------------------------------------------- */
export function FileRow({
  file,
  onOpen,
  onDownload,
  selected,
  selectionActive,
  onToggleSelect,
}: {
  file: FileItem;
  onOpen: () => void;
  onDownload: () => void;
  /** Selection wiring (multi-select). When `onToggleSelect` is set, the row is selectable. */
  selected?: boolean;
  selectionActive?: boolean;
  onToggleSelect?: () => void;
}) {
  const selectable = Boolean(onToggleSelect);
  const handleClick = () => {
    if (selectable && selectionActive) onToggleSelect!();
    else onOpen();
  };
  return (
    <li className="group">
      <div
        role="button"
        tabIndex={0}
        aria-label={`Open ${file.name}`}
        onClick={handleClick}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            handleClick();
          }
        }}
        className={cn(
          "flex w-full cursor-pointer items-center gap-4 rounded-lg px-2.5 py-3 text-left outline-none",
          "transition-colors duration-200",
          "hover:bg-card focus-visible:bg-card focus-visible:ring-2 focus-visible:ring-accent/40",
          selected && "bg-accent-subtle/25",
        )}
      >
        {selectable && (
          <div
            className={cn(
              "transition-opacity duration-150",
              selected || selectionActive
                ? "opacity-100"
                : "opacity-0 group-hover:opacity-100",
            )}
          >
            <SelectCheck checked={Boolean(selected)} onToggle={onToggleSelect!} />
          </div>
        )}
        <FileTile kind={file.kind} thumbUrl={file.thumbUrl} />

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="truncate font-mono text-[14px] tracking-[-0.002em] text-heading">
              {file.name}
            </span>
            {file.collection && (
              <span className="hidden shrink-0 font-body text-[12.5px] text-muted md:inline">
                · {file.collection}
              </span>
            )}
          </div>
          {file.preview ? (
            <p className="mt-1 line-clamp-1 font-body text-[13.5px] leading-[1.55] text-muted">
              {file.preview}
            </p>
          ) : (
            <p className="mt-1 font-mono text-[12px] tracking-tight text-muted">
              {file.size}
            </p>
          )}
        </div>

        {file.tags && (
          <div className="hidden shrink-0 items-center gap-1.5 md:flex">
            {file.tags.slice(0, 2).map((t) => (
              <span
                key={t}
                className="rounded-full border border-line bg-card/70 px-2 py-0.5 font-mono text-[11px] tracking-tight text-fg"
              >
                {t}
              </span>
            ))}
          </div>
        )}

        <span className="hidden w-[120px] shrink-0 text-right font-mono text-[12px] tabular-nums text-muted md:inline">
          {file.opened}
        </span>

        <HoverActions file={file} onOpen={onOpen} onDownload={onDownload} />
      </div>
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
  const selectable = Boolean(onToggleSelect);
  const handleClick = () => {
    if (selectable && selectionActive) onToggleSelect!();
    else onOpen();
  };
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleClick();
        }
      }}
      className={cn(
        // w-full + h-full + a min-height so every card fills its grid column
        // and matches the tallest card in the row, footer pinned to the bottom.
        "group relative flex h-full w-full min-h-[170px] cursor-pointer flex-col gap-4 rounded-xl p-4 text-left outline-none",
        "border bg-surface",
        "transition-[border-color,background-color,transform] duration-200",
        "hover:-translate-y-[1px] hover:border-line-strong hover:bg-card/60",
        "focus-visible:ring-2 focus-visible:ring-accent/40",
        selected ? "border-accent-border bg-accent-subtle/25" : "border-line",
      )}
    >
      {selectable && (
        <div
          className={cn(
            "absolute left-2.5 top-2.5 z-10 transition-opacity duration-150",
            selected || selectionActive
              ? "opacity-100"
              : "opacity-0 group-hover:opacity-100",
          )}
        >
          <SelectCheck checked={Boolean(selected)} onToggle={onToggleSelect!} />
        </div>
      )}
      <div className="flex items-start justify-between gap-2">
        <FileTile kind={file.kind} size={38} thumbUrl={file.thumbUrl} />
        <div className="relative h-9 shrink-0">
          {/* Size shows by default; the ⋮ menu fades in on hover/focus in its place. */}
          <span className="absolute right-0 top-0.5 font-mono text-[12px] tabular-nums text-muted transition-opacity duration-150 group-hover:opacity-0 group-focus-within:opacity-0">
            {file.size}
          </span>
          <div className="absolute right-0 top-0 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
            <FileActionsMenu file={file} compact />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col">
        {/* break long, unspaced filenames so they never bleed past the card. */}
        <span className="line-clamp-2 font-mono text-[13.5px] leading-[1.45] text-heading [overflow-wrap:anywhere]">
          {file.name}
        </span>
        {file.collection && (
          <span className="mt-1.5 truncate font-body text-[12.5px] text-muted">
            {file.collection}
          </span>
        )}
      </div>

      <div className="mt-auto flex items-center justify-between border-t border-line/60 pt-3">
        <span className="font-mono text-[11.5px] tracking-tight text-muted">
          {file.opened}
        </span>
        {file.tags?.[0] && (
          <span className="rounded-full border border-line bg-card/70 px-2 py-0.5 font-mono text-[10.5px] tracking-tight text-fg">
            {file.tags[0]}
          </span>
        )}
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
              <FileCard key={file.id} file={file} onOpen={() => onOpenFile(file)} />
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
