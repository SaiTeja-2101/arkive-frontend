"use client";

import { ChevronRight, Clock3, FolderPlus } from "lucide-react";
import { LibraryArt } from "./LibraryArt";
import { SharedFiles } from "./SharedFiles";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  listFiles,
  getCollectionFiles,
  restoreFile,
  purgeFile,
  addFileToCollection,
  renameCollection,
  deleteCollection,
  type BackendCollectionSummary,
  type BackendFile,
  type BackendFolder,
  type BreadcrumbEntry,
} from "@/lib/api";
import { FileRow, FileCard, ALL_AUTO_SLUGS } from "./FileBrowser";
import { FileGlyph } from "./FileGlyph";
import { FolderMark, LibraryHeading as ViewHeader } from "./LibraryHeading";
import { Spinner } from "./Spinner";
import { useFileSelection, SelectionBar } from "./FileSelection";
import { useDashboard } from "./DashboardChrome";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  backendToFileItem,
  formatBytes,
  recencyTs,
  type FileItem,
} from "./data";

const EASE = [0.25, 0.1, 0.25, 1] as const;

function EmptyState({
  title,
  note,
  glyph,
  action,
}: {
  title: React.ReactNode;
  note: string;
  glyph?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div className="workspace-panel mt-6 grid justify-items-center gap-2.5 px-5 py-12 text-center">
      {glyph ?? <LibraryArt kind="folder" />}
      <p className="workspace-section-title text-heading">
        {title}
      </p>
      <p className="max-w-[360px] font-body text-[13.5px] leading-[1.55] text-muted">
        {note}
      </p>
      {action}
    </div>
  );
}

function ListError({ onRetry }: { onRetry: () => void }) {
  return <div role="alert" className="workspace-panel mt-6 flex flex-wrap items-center justify-between gap-3 px-4 py-3">
    <p>Couldn’t load files.</p>
    <button type="button" className="workspace-button" onClick={onRetry}>Retry</button>
  </div>;
}

function LoadingRows() {
  return (
    <div className="workspace-panel mt-6 flex flex-col divide-y divide-line">
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="flex items-center gap-4 rounded-lg px-2.5 py-3"
        >
          <span className="h-10 w-10 shrink-0 animate-pulse rounded-md bg-card" />
          <span className="h-3 flex-1 animate-pulse rounded bg-card" style={{ maxWidth: 160 + i * 40 }} />
        </div>
      ))}
    </div>
  );
}

const listWrap: Variants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0 } },
};
const listItem: Variants = {
  hidden: { opacity: 0, y: 6 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.15, ease: EASE } },
};

/* -------------------------------------------------------------------------- */
/* Recent — every file by last-opened                                          */
/* -------------------------------------------------------------------------- */
function useLibraryClock() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => setNow(Date.now());
    const timer = window.setInterval(update, 60_000);
    window.addEventListener("focus", update);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", update); };
  }, []);
  return now;
}

function groupActivity(files: FileItem[], now: number) {
  // Local midnight boundaries keep a 23- or 25-hour day in the right group.
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - 8);
  const groups = [
    { title: "Today", start: +today, items: [] as FileItem[] },
    { title: "Yesterday", start: +yesterday, items: [] as FileItem[] },
    { title: "Previous 7 days", start: +startOfWeek, items: [] as FileItem[] },
    { title: "Earlier", start: -Infinity, items: [] as FileItem[] },
  ];
  for (const file of files) {
    const timestamp = recencyTs(file);
    const group = groups.find(bucket => timestamp >= bucket.start) ?? groups[3];
    const date = new Date(timestamp);
    const when = !timestamp ? "—" : timestamp >= +yesterday
      ? date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
      : date.toLocaleDateString(undefined, { day: "numeric", month: "short", ...(date.getFullYear() !== today.getFullYear() && { year: "numeric" }) });
    group.items.push({ ...file, opened: (file.lastOpenedAt ? "Opened " : "Uploaded ") + when });
  }
  return groups.filter(group => group.items.length);
}

export function RecentView({
  onOpenFile,
  onDownloadFile,
  collections = [],
  onChanged,
}: {
  onOpenFile: (f: FileItem) => void;
  onDownloadFile: (f: FileItem) => void;
  collections?: BackendCollectionSummary[];
  onChanged?: () => void;
}) {
  const now = useLibraryClock();
  const { filesVersion, openUpload } = useDashboard();
  const [files, setFiles] = useState<FileItem[] | "error" | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const sel = useFileSelection();
  const activity = useMemo(() => groupActivity(Array.isArray(files) ? files : [], now), [files, now]);

  useEffect(() => {
    let live = true;
    listFiles({ sort: "recent" })
      .then((rows) => {
        if (live) setFiles(rows.map(backendToFileItem));
      })
      .catch(() => {
        if (live) setFiles("error");
      });
    return () => {
      live = false;
    };
  }, [reloadKey, filesVersion]);

  const handleBulk = (action: "deleted" | "added") => {
    if (action === "deleted") {
      setFiles((prev) => Array.isArray(prev) ? prev.filter((f) => !sel.selected.has(f.id)) : prev);
    }
    sel.clear();
    setReloadKey((k) => k + 1);
    onChanged?.();
  };

  return (
    <section>
      <ViewHeader title="Recent" />
      {files === null ? (
        <LoadingRows />
      ) : files === "error" ? (
        <ListError onRetry={() => setReloadKey((value) => value + 1)} />
      ) : files.length === 0 ? (
        <EmptyState
          glyph={<LibraryArt kind="recent" />}
          title="No recent files"
          note="Upload a file to get started."
          action={<button type="button" className="workspace-button mt-2" onClick={openUpload}>Upload files</button>}
        />
      ) : (
        activity.map(({ title, items }) => (
          <section key={title} aria-label={title} className="mt-6">
            <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold">
              {title}<span className="workspace-meta font-normal tabular-nums">{items.length}</span>
            </h2>
            <ul className="workspace-panel divide-y divide-line">
              {items.map(f => (
                <FileRow key={f.id} file={f} onOpen={() => onOpenFile(f)} onDownload={() => onDownloadFile(f)}
                  selected={sel.isSelected(f.id)} selectionActive={sel.active} onToggleSelect={() => sel.toggle(f.id)} />
              ))}
            </ul>
          </section>
        ))
      )}

      <SelectionBar
        count={sel.count}
        ids={sel.ids}
        collections={collections}
        onClear={sel.clear}
        onChanged={handleBulk}
      />
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Shared — files with an active public link                                   */
/* -------------------------------------------------------------------------- */
export function SharedView({
  onOpenFile,
  onDownloadFile,
  reloadKey,
}: {
  onOpenFile: (f: FileItem) => void;
  onDownloadFile: (f: FileItem) => void;
  /** Bump to refetch (e.g. after a link is created/revoked in the viewer). */
  reloadKey?: number;
}) {
  const { filesVersion } = useDashboard();
  const [files, setFiles] = useState<FileItem[] | "error" | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    listFiles({ shared: true })
      .then((rows) => {
        if (live) setFiles(rows.map(backendToFileItem));
      })
      .catch(() => {
        if (live) setFiles("error");
      });
    return () => {
      live = false;
    };
  }, [reloadKey, filesVersion, attempt]);

  return (
    <section>
      <ViewHeader title="Shared" description="Manage public links and check when they expire." />
      {files === null ? (
        <LoadingRows />
      ) : files === "error" ? (
        <ListError onRetry={() => setAttempt((value) => value + 1)} />
      ) : files.length === 0 ? (
        <EmptyState
          title="Nothing shared yet"
          note="Open a file and choose Share to create a link. You can manage active links here."
          action={<Link className="workspace-button mt-2" href="/dashboard/search">Find a file</Link>}
          glyph={<LibraryArt kind="shared" />}
        />
      ) : (
        <SharedFiles files={files} onOpenFile={onOpenFile} onDownloadFile={onDownloadFile}
          onRefresh={() => setAttempt(value => value + 1)} />
      )}
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Trash — soft-deleted files with Restore / Delete-forever                    */
/* -------------------------------------------------------------------------- */
const TRASH_RETENTION_DAYS = 30;

function retention(deletedAt: string | null, now: number) {
  if (!deletedAt || !Number.isFinite(Date.parse(deletedAt))) return null;
  const ms = Date.parse(deletedAt) + TRASH_RETENTION_DAYS * 86_400_000 - now;
  const days = Math.min(TRASH_RETENTION_DAYS, Math.ceil(ms / 86_400_000));
  return { urgent: days <= 5, text: days <= 0 ? "Pending deletion" : days === 1 ? "Under 24 hours left" : days + " days left" };
}

export function TrashView({ onChanged }: { onChanged?: () => void }) {
  const now = useLibraryClock();
  const [files, setFiles] = useState<BackendFile[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmPurge, setConfirmPurge] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    listFiles({ deleted: true })
      .then(rows => { if (live) setFiles(rows); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [retry]);

  const handleRestore = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await restoreFile(id);
      setFiles((prev) => prev?.filter((f) => f.id !== id) ?? null);
      onChanged?.();
    } catch (e) {
      setError(
        (e as Error).message === "duplicate_exists"
          ? "An identical file already exists, so this copy can't be restored."
          : "Couldn't restore that file.",
      );
    } finally {
      setBusyId(null);
    }
  };

  const handlePurge = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await purgeFile(id);
      setFiles((prev) => prev?.filter((f) => f.id !== id) ?? null);
      setConfirmPurge(null);
      onChanged?.();
    } catch {
      setError("Couldn't permanently delete that file.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section>
      <ViewHeader title="Trash" />
      <p className="mt-2 flex items-start gap-2 text-[13px] text-muted">
        <Clock3 size={15} className="mt-0.5 shrink-0" /> Files are permanently deleted after {TRASH_RETENTION_DAYS} days.
      </p>

      {error && (
        <p className="mt-4 rounded-lg border border-line bg-card px-3 py-2 font-mono text-[12.5px] text-fg">
          {error}
        </p>
      )}

      {failed ? (
        <ListError onRetry={() => { setFailed(false); setRetry(n => n + 1); }} />
      ) : files === null ? (
        <LoadingRows />
      ) : files.length === 0 ? (
        <EmptyState
          title="Trash is empty"
          note="Files you delete land here. You can restore them or remove them for good."
          glyph={<LibraryArt kind="trash" />}
        />
      ) : (
        <ul className="workspace-panel mt-6 divide-y divide-line">
          {files.map((f) => {
            const item = backendToFileItem(f);
            const isConfirming = confirmPurge === f.id;
            const busy = busyId === f.id;
            const remaining = retention(f.deletedAt, now);
            return (
              <li
                key={f.id}
                className="trash-row flex flex-wrap items-center gap-3 px-4 py-3 sm:gap-4"
              >
                <FileGlyph name={item.name} mime={item.mime} size={28} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-heading">
                    {f.name}
                  </p>
                  <p className="workspace-meta mt-0.5">
                    {formatBytes(f.size)}
                    {f.deletedAt && " · Deleted " + new Date(f.deletedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  </p>
                </div>

                <div className="trash-actions flex items-center gap-2">
                  {remaining && <span className={cn("workspace-meta mr-2 flex-1 tabular-nums", remaining.urgent && "retention-urgent")}>{remaining.text}</span>}
                  <button
                    type="button"
                    disabled={busyId !== null}
                    onClick={() => handleRestore(f.id)}
                    className="workspace-button"
                  >
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 9a8 8 0 1 1-1.5 4.5" />
                      <path d="M4 4v5h5" />
                    </svg>
                    {busy && !isConfirming ? "…" : "Restore"}
                  </button>
                  <button
                    type="button"
                    disabled={busyId !== null}
                    aria-label={"Delete " + f.name + " forever"}
                    onClick={() => setConfirmPurge(f.id)}
                    className="workspace-button workspace-icon workspace-danger"
                  >
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4.5 6.5h15M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5" />
                      <path d="M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5" />
                    </svg>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ConfirmDialog
        open={confirmPurge !== null}
        title="Delete forever?"
        body={
          <>
            <span className="font-mono text-fg">
              {files?.find((f) => f.id === confirmPurge)?.name ?? "This file"}
            </span>{" "}
            will be permanently deleted. This can&apos;t be undone.
          </>
        }
        confirmLabel="Delete forever"
        busy={busyId !== null && busyId === confirmPurge}
        onConfirm={() => confirmPurge && handlePurge(confirmPurge)}
        onClose={() => busyId === null && setConfirmPurge(null)}
      />
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Skeleton card — shimmer placeholder matching FileCard's footprint           */
/* -------------------------------------------------------------------------- */
function SkeletonCard() {
  return (
    <div className="flex h-full min-h-[170px] flex-col gap-4 rounded-xl border border-line bg-surface p-4">
      <div className="flex items-start justify-between">
        <span className="h-[38px] w-[38px] animate-pulse rounded-md bg-card" />
        <span className="h-3 w-10 animate-pulse rounded bg-card" />
      </div>
      <div className="flex flex-col gap-2">
        <span className="h-3.5 w-3/4 animate-pulse rounded bg-card" />
        <span className="h-3 w-1/3 animate-pulse rounded bg-card" />
      </div>
      <div className="mt-auto border-t border-line/60 pt-3">
        <span className="block h-3 w-16 animate-pulse rounded bg-card" />
      </div>
    </div>
  );
}

function CardGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

/* Skeleton shaped like the real folder-detail view (breadcrumb → header → toolbar → grids). */
function FolderDetailSkeleton() {
  return (
    <section>
      {/* breadcrumb */}
      <div className="flex items-center gap-2">
        <span className="h-3 w-24 animate-pulse rounded bg-card" />
        <span className="h-3 w-3 animate-pulse rounded bg-card" />
        <span className="h-3 w-20 animate-pulse rounded bg-card" />
      </div>
      {/* header + toolbar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <span className="h-12 w-12 animate-pulse rounded-xl bg-card" />
          <div className="flex flex-col gap-2">
            <span className="h-6 w-56 animate-pulse rounded bg-card" />
            <span className="h-3 w-40 animate-pulse rounded bg-card" />
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="h-10 w-24 animate-pulse rounded-full bg-card" />
          <span className="h-10 w-28 animate-pulse rounded-full bg-card" />
          <span className="h-10 w-10 animate-pulse rounded-full bg-card" />
        </div>
      </div>
      {/* folders + files */}
      <div className="mt-7">
        <span className="block h-3 w-16 animate-pulse rounded bg-card" />
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex h-[74px] items-center gap-3 rounded-xl border border-line bg-surface p-4">
              <span className="h-10 w-10 animate-pulse rounded-lg bg-card" />
              <span className="h-3.5 flex-1 animate-pulse rounded bg-card" />
            </div>
          ))}
        </div>
      </div>
      <CardGridSkeleton count={4} />
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Collections grid — real collections, clickable, + create-your-own           */
/* -------------------------------------------------------------------------- */
export function CollectionsGridView({
  collections,
  onOpen,
  onNewCollection,
}: {
  collections: BackendCollectionSummary[];
  onOpen: (collectionId: string) => void;
  onNewCollection?: () => void;
}) {
  const { filesVersion, collectionsVersion } = useDashboard();
  const [previews, setPreviews] = useState<Map<string, FileItem[]>>();
  const hasContents = collections.some(c => c.fileCount > 0);
  useEffect(() => {
    if (!hasContents) return;
    let live = true;
    // One bounded request for all folders. Only show confirmed direct memberships.
    listFiles({ sort: "recent" }).then(rows => {
      if (!live) return;
      const next = new Map<string, FileItem[]>();
      for (const row of rows) {
        for (const membership of row.collections ?? []) {
          const items = next.get(membership.id) ?? [];
          if (items.length < 3) items.push(backendToFileItem(row));
          next.set(membership.id, items);
        }
      }
      setPreviews(next);
    }).catch(() => { if (live) setPreviews(new Map()); });
    return () => { live = false; };
  }, [filesVersion, collectionsVersion, hasContents]);

  // Manual roots (the user's own folders, shown whether empty or not) +
  // ALL eight AI auto-categories. Empty/never-used categories render as
  // non-clickable "no files yet" placeholders, mirroring the Home grid, so the
  // full set is always visible. Subfolders (manual with a parent) live inside
  // their folder, not here.
  const shown = useMemo(() => {
    const folders = collections
      .filter((c) => c.kind === "manual" && !c.parentId)
      .sort((a, b) => a.name.localeCompare(b.name));

    const realAuto = new Map(
      collections.filter((c) => c.kind === "auto").map((c) => [c.slug, c] as const),
    );
    const knownSlugs = new Set(ALL_AUTO_SLUGS.map((k) => k.slug));
    const autos: BackendCollectionSummary[] = ALL_AUTO_SLUGS.map(
      (known): BackendCollectionSummary =>
        realAuto.get(known.slug) ?? {
          id: `placeholder-${known.slug}`,
          name: known.name,
          slug: known.slug,
          kind: "auto",
          createdAt: "",
          fileCount: 0,
          subfolderCount: 0,
          lastGrowAt: null,
          parentId: null,
        },
    );
    // Defensive: surface any real auto-collection not in the known eight.
    for (const c of realAuto.values()) {
      if (!knownSlugs.has(c.slug)) autos.push(c);
    }
    // Non-empty categories first (by count desc); empty placeholders keep the
    // canonical ALL_AUTO_SLUGS order (Array.sort is stable in V8).
    autos.sort((a, b) => {
      const an = a.fileCount > 0 ? 1 : 0;
      const bn = b.fileCount > 0 ? 1 : 0;
      if (an !== bn) return bn - an;
      return b.fileCount - a.fileCount;
    });
    return [...folders, ...autos];
  }, [collections]);

  return (
    <section>
      <ViewHeader
        title="Collections"
        right={
          onNewCollection && (
            <button
              type="button"
              onClick={onNewCollection}
              className="workspace-button workspace-primary"
            >
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
              New collection
            </button>
          )
        }
      />
      {(["manual", "auto"] as const).map((kind) => {
        const group = shown.filter(c => c.kind === kind && !c.id.startsWith("placeholder-"));
        const unused = kind === "auto" ? shown.filter(c => c.id.startsWith("placeholder-")) : [];
        const label = kind === "manual" ? "Your folders" : "Automatic collections";
        return (
          <section key={kind} aria-label={label} className="mt-6">
            <h2 className="workspace-section-title mb-3">{label}</h2>
            {group.length > 0 ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {group.map(collection => <CollectionGridCard key={collection.id} collection={collection}
                  previews={previews?.get(collection.id)} onOpen={() => onOpen(collection.id)} />)}
              </div>
            ) : kind === "manual" && onNewCollection ? (
              <button type="button" onClick={onNewCollection} className="workspace-panel folder-invite">
                <FolderPlus size={22} className="workspace-link" aria-hidden /> Create your first folder
              </button>
            ) : <p className="text-sm text-muted">Arkive groups related uploads here as you add files.</p>}
            {unused.length > 0 && (
              <details className="mt-3 text-[13px] text-muted">
                <summary className="w-fit cursor-pointer rounded-md py-3 hover:text-heading">Categories with no files ({unused.length})</summary>
                <p className="leading-6">{unused.map(c => c.name).join(" · ")}</p>
              </details>
            )}
          </section>
        );
      })}
    </section>
  );
}

function CollectionGridCard({ collection: c, previews, onOpen }: {
  collection: BackendCollectionSummary;
  previews?: FileItem[];
  onOpen: () => void;
}) {
  const folders = c.subfolderCount ?? 0;
  const count = c.fileCount + (c.fileCount === 1 ? " file" : " files");
  return (
    <button type="button" className="folder-card workspace-panel" onClick={onOpen}>
      <span className="flex min-w-0 items-center gap-3">
        <FolderMark size={36} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold" title={c.name}>{c.name}</span>
          <span className="workspace-meta mt-0.5 block truncate">{count}{folders > 0 && " · " + folders + (folders === 1 ? " folder" : " folders")}</span>
        </span>
        <ChevronRight size={16} aria-hidden className="shrink-0 text-muted" />
      </span>
      <span className="folder-sample workspace-meta">
        {c.fileCount && previews?.length ? (
          <>
            <span className="flex shrink-0 items-center gap-0.5">
              {previews.slice(0, c.fileCount).map(file => (
                <FileGlyph key={file.id} name={file.name} mime={file.mime} thumbUrl={file.thumbUrl} size={21} />
              ))}
            </span>
            <span className="truncate" title={previews[0].name}>{previews[0].name}</span>
          </>
        ) : c.fileCount ? "View files" : folders ? "Browse subfolders" : "Empty folder"}
      </span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Collection detail — one collection's files (+ manual edit controls)         */
/* -------------------------------------------------------------------------- */
type DetailState = {
  name: string;
  kind: "auto" | "manual";
  parentId: string | null;
  folders: BackendFolder[];
  breadcrumb: BreadcrumbEntry[];
  files: FileItem[];
  totalBytes: number;
};

export function CollectionDetailView({ collectionId }: { collectionId: string }) {
  const d = useDashboard();
  const reduceMotion = useReducedMotion();
  const [state, setState] = useState<DetailState | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [view, setView] = useState<"grid" | "list">("grid");
  const [addOpen, setAddOpen] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [draftName, setDraftName] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);
  const reload = useCallback(() => setReloadKey((k) => k + 1), []);

  const prevIdRef = useRef(collectionId);
  const loadedRef = useRef(false);
  useEffect(() => {
    let live = true;
    const isNav = prevIdRef.current !== collectionId;
    prevIdRef.current = collectionId;
    if (isNav) {
      setState(null);
      setNotFound(false);
      loadedRef.current = false;
    }
    getCollectionFiles(collectionId)
      .then(({ collection, folders, breadcrumb, files }) => {
        if (!live) return;
        loadedRef.current = true;
        setNotFound(false);
        setState({
          name: collection.name,
          kind: collection.kind,
          parentId: collection.parentId,
          folders: folders ?? [],
          breadcrumb: breadcrumb ?? [],
          // `f.size` is a postgres bigint → STRING at runtime; Number() it.
          files: files.map(backendToFileItem),
          totalBytes: files.reduce((sum, f) => sum + Number(f.size ?? 0), 0),
        });
      })
      .catch((err) => {
        // Surface failures on first load (no data yet) instead of an endless
        // skeleton. A failed *silent* refresh (we already have data) is ignored.
        if (live && !loadedRef.current) {
          console.error("[collection] load failed", err);
          setNotFound(true);
        }
      });
    return () => {
      live = false;
    };
    // d.collectionsVersion → silent refresh after an upload / new folder.
    // d.filesVersion → silent refresh after a file rename / delete.
  }, [collectionId, reloadKey, d.collectionsVersion, d.filesVersion]);

  const existingIds = useMemo(
    () => new Set((state?.files ?? []).map((f) => f.id)),
    [state],
  );

  const sel = useFileSelection();
  const handleBulk = (action: "deleted" | "added") => {
    if (action === "deleted") {
      setState((prev) =>
        prev ? { ...prev, files: prev.files.filter((f) => !sel.selected.has(f.id)) } : prev,
      );
    }
    sel.clear();
    reload();
    void d.refetchCollections();
    void d.refetchStorage();
  };

  const handleAddFiles = async (ids: string[]) => {
    for (const id of ids) {
      try {
        await addFileToCollection(collectionId, id);
      } catch (e) {
        console.error("add to collection failed", e);
      }
    }
    setAddOpen(false);
    reload();
    void d.refetchCollections();
  };

  const handleRename = async () => {
    const trimmed = draftName.trim();
    if (!trimmed || trimmed === state?.name) {
      setRenaming(false);
      return;
    }
    setBusy(true);
    try {
      await renameCollection(collectionId, trimmed);
      setRenaming(false);
      reload();
      void d.refetchCollections();
    } catch (e) {
      console.error("rename failed", e);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteCollection(collectionId);
      void d.refetchCollections();
      void d.refetchStorage();
      if (state?.parentId) d.openCollection(state.parentId);
      else d.goToCollections();
    } catch (e) {
      console.error("delete failed", e);
      setBusy(false);
    }
  };

  const onPickFiles = (files: File[]) => {
    if (files.length) d.uploadToCollection(files, collectionId);
  };
  const onPickFolder = (files: File[]) => {
    if (files.length) void d.uploadFolderToCollection(files, collectionId);
  };
  const onDropFiles = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length) d.uploadToCollection(files, collectionId);
  };

  if (notFound) {
    return (
      <section>
        <BackToCollections onClick={d.goToCollections} />
        <EmptyState
          title="This folder is gone."
          note="It may have been deleted. Head back to your collections."
        />
      </section>
    );
  }

  // Loading — a skeleton shaped like the real folder view.
  if (state === null) {
    return <FolderDetailSkeleton />;
  }

  const isManual = state.kind === "manual";
  const isEmpty = state.folders.length === 0 && state.files.length === 0;
  const itemCount = state.folders.length + state.files.length;

  return (
    <section>
      {/* Hidden inputs that the toolbar drives. */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="sr-only"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => {
          if (e.target.files) onPickFiles(Array.from(e.target.files));
          e.target.value = "";
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        className="sr-only"
        aria-hidden
        tabIndex={-1}
        onChange={(e) => {
          if (e.target.files) onPickFolder(Array.from(e.target.files));
          e.target.value = "";
        }}
        {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
      />

      {/* Breadcrumb */}
      <Breadcrumb
        trail={state.breadcrumb}
        onRoot={d.goToCollections}
        onCrumb={(id) => d.openCollection(id)}
      />

      {/* Header */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 items-center gap-3.5">
          <FolderMark size={40} />
          <div className="min-w-0">
            {renaming ? (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  autoFocus
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void handleRename();
                    if (e.key === "Escape") setRenaming(false);
                  }}
                  className="workspace-text-input w-full min-w-0 sm:w-[min(360px,45vw)]"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRename()}
                  className="workspace-button workspace-primary"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setRenaming(false)}
                  className="workspace-button workspace-quiet"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <h1 className="workspace-title wrap-anywhere">
                {state.name}
              </h1>
            )}
            <p className="mt-0.5 font-mono text-[12px] text-fg">
              {isManual ? "Folder" : "Auto-grouped"}
              <span className="text-muted">
                {" · "}
                {itemCount} item{itemCount === 1 ? "" : "s"}
                {state.totalBytes > 0 ? ` · ${formatBytes(state.totalBytes)}` : ""}
              </span>
            </p>
          </div>
        </div>

        {/* Toolbar — both kinds can upload / add (auto is add-only: no rename/delete) */}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {!renaming && (
            <>
              <ToolbarButton
                primary
                label="Upload"
                onClick={() => fileInputRef.current?.click()}
                glyph="M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"
              />
              <ToolbarButton
                label="New folder"
                onClick={() => d.openCreateCollection(collectionId)}
                glyph="M4 9.5h5l1.6-2H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10.5a1 1 0 0 1 1-1zM11.5 14.5h5M14 12v5"
              />
              <MoreMenu
                items={[
                  {
                    label: "Upload a folder",
                    glyph: "M4 9.5h5l1.6-2H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10.5a1 1 0 0 1 1-1zM12 16v-4M10 14l2-2 2 2",
                    onClick: () => folderInputRef.current?.click(),
                  },
                  {
                    label: "Add existing files",
                    glyph: "M9 12h6M12 9v6M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
                    onClick: () => setAddOpen(true),
                  },
                  ...(isManual
                    ? [
                        {
                          label: "Rename folder",
                          glyph: "M4 20h4L18.5 9.5a2.12 2.12 0 0 0-3-3L5 17v3zM13.5 6.5l3 3",
                          onClick: () => {
                            setDraftName(state.name);
                            setRenaming(true);
                          },
                        },
                        {
                          label: "Delete folder",
                          glyph: "M4.5 6.5h15M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5M6.5 6.5 7.4 19a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-12.5",
                          danger: true,
                          onClick: () => setConfirmDelete(true),
                        },
                      ]
                    : []),
                ]}
              />
              <span aria-hidden className="mx-0.5 h-6 w-px bg-line" />
            </>
          )}
          <ViewToggleMini view={view} onChange={setView} />
        </div>
      </div>

      {confirmDelete && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-card/60 px-4 py-3">
          <span className="font-body text-[13.5px] text-heading">
            Delete this folder? Files inside it are kept; only the grouping is removed.
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmDelete(false)}
              className="workspace-button workspace-quiet"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDelete()}
              className="workspace-button"
            >
              {busy ? "Deleting…" : "Delete folder"}
            </button>
          </div>
        </div>
      )}

      {/* Contents — drag-and-drop target (both kinds can add files) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDropFiles}
        className="relative mt-6"
      >
        {dragOver && (
          <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center rounded-2xl border-2 border-dashed border-accent-border bg-accent-subtle/40 backdrop-blur-[1px]">
            <span className="font-body text-[15px] font-semibold text-accent">
              Drop to upload here
            </span>
          </div>
        )}

        {isEmpty ? (
          <DropZoneEmpty
            onUpload={() => fileInputRef.current?.click()}
            onNewFolder={() => d.openCreateCollection(collectionId)}
          />
        ) : (
          <motion.div
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
            variants={listWrap}
          >
            {state.folders.length > 0 && (
              <>
                <SectionLabel>Folders</SectionLabel>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  {state.folders.map((fld) => (
                    <motion.div key={fld.id} variants={listItem} className="h-full">
                      <FolderTileCard folder={fld} onOpen={() => d.openCollection(fld.id)} />
                    </motion.div>
                  ))}
                </div>
              </>
            )}

            {state.files.length > 0 && (
              <>
                {state.folders.length > 0 && (
                  <SectionLabel className="mt-7">Files</SectionLabel>
                )}
                {view === "grid" ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                    {state.files.map((f) => (
                      <motion.div key={f.id} variants={listItem} className="h-full">
                        <FileCard
                          file={f}
                          onOpen={() => d.openFile(f)}
                          selected={sel.isSelected(f.id)}
                          selectionActive={sel.active}
                          onToggleSelect={() => sel.toggle(f.id)}
                        />
                      </motion.div>
                    ))}
                  </div>
                ) : (
                  <ul className="workspace-panel divide-y divide-line">
                    {state.files.map((f) => (
                        <FileRow key={f.id}
                          file={f}
                          onOpen={() => d.openFile(f)}
                          onDownload={() => d.downloadFile(f)}
                          selected={sel.isSelected(f.id)}
                          selectionActive={sel.active}
                          onToggleSelect={() => sel.toggle(f.id)}
                        />
                    ))}
                  </ul>
                )}
              </>
            )}
          </motion.div>
        )}
      </div>

      <AddFilesDialog
        open={addOpen}
        existingIds={existingIds}
        onClose={() => setAddOpen(false)}
        onAdd={handleAddFiles}
      />

      <SelectionBar
        count={sel.count}
        ids={sel.ids}
        collections={d.collections}
        onClear={sel.clear}
        onChanged={handleBulk}
      />
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Collection-detail building blocks                                           */
/* -------------------------------------------------------------------------- */
function BackToCollections({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="mb-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-muted outline-none transition-colors duration-200 hover:text-heading"
    >
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 6l-6 6 6 6" />
      </svg>
      Collections
    </button>
  );
}

function Breadcrumb({
  trail,
  onRoot,
  onCrumb,
}: {
  trail: BreadcrumbEntry[];
  onRoot: () => void;
  onCrumb: (id: string) => void;
}) {
  const Sep = () => (
    <svg aria-hidden viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted/70">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[13px] font-medium">
      <button
        type="button"
        onClick={onRoot}
        className="text-muted outline-none transition-colors hover:text-heading"
      >
        Collections
      </button>
      {trail.map((c, i) => {
        const last = i === trail.length - 1;
        return (
          <span key={c.id} className="flex items-center gap-1.5">
            <Sep />
            {last ? (
              <span className="text-heading">{c.name}</span>
            ) : (
              <button
                type="button"
                onClick={() => onCrumb(c.id)}
                className="max-w-[180px] truncate text-muted outline-none transition-colors hover:text-heading"
              >
                {c.name}
              </button>
            )}
          </span>
        );
      })}
    </nav>
  );
}

function SectionLabel({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p className={cn("mb-3 text-sm font-semibold text-heading", className)}>
      {children}
    </p>
  );
}

function FolderTileCard({
  folder,
  onOpen,
}: {
  folder: BackendFolder;
  onOpen: () => void;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileHover={reduceMotion ? undefined : { y: -2 }}
      className={cn(
        "group flex h-full w-full items-center gap-3 rounded-xl p-4 text-left outline-none",
        "border border-line bg-surface",
        "transition-[border-color,background-color] duration-200",
        "hover:border-line-strong hover:bg-card/60 focus-visible:ring-2 focus-visible:ring-accent/40",
      )}
    >
      <FolderMark size={32} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-heading text-[14.5px] font-semibold tracking-[-0.01em] text-heading">
          {folder.name}
        </span>
        <span className="mt-0.5 block font-mono text-[11.5px] text-muted">
          {folder.itemCount} item{folder.itemCount === 1 ? "" : "s"}
        </span>
      </span>
      <svg aria-hidden viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted transition-colors group-hover:text-accent">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </motion.button>
  );
}

function ToolbarButton({
  label,
  glyph,
  onClick,
  primary,
}: {
  label: string;
  glyph: string;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("workspace-button", primary && "workspace-primary")}
    >
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d={glyph} />
      </svg>
      {label}
    </button>
  );
}

type MenuItem = {
  label: string;
  glyph: string;
  onClick: () => void;
  danger?: boolean;
};

function MoreMenu({ items }: { items: MenuItem[] }) {
  const reduceMotion = useReducedMotion();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="More actions"
        aria-expanded={open}
        className={cn("workspace-button workspace-icon", open && "workspace-toggle-selected")}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden>
          <circle cx="5" cy="12" r="1.6" />
          <circle cx="12" cy="12" r="1.6" />
          <circle cx="19" cy="12" r="1.6" />
        </svg>
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="menu"
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: EASE }}
            className="absolute right-0 top-[calc(100%+8px)] z-50 w-[220px] overflow-hidden rounded-xl border border-line bg-surface p-1.5 shadow-[0_18px_40px_-22px_rgba(0,0,0,0.55),0_40px_80px_-30px_rgba(0,0,0,0.6)]"
          >
            {items.map((it) => (
              <button
                key={it.label}
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  it.onClick();
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left outline-none transition-colors duration-150",
                  it.danger
                    ? "text-fg hover:bg-card hover:text-heading"
                    : "text-fg hover:bg-card hover:text-heading",
                )}
              >
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" className={it.danger ? "text-fg" : "text-muted"}>
                  <path d={it.glyph} />
                </svg>
                <span className="font-body text-[13.5px] font-medium tracking-[-0.005em]">
                  {it.label}
                </span>
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ViewToggleMini({
  view,
  onChange,
}: {
  view: "grid" | "list";
  onChange: (v: "grid" | "list") => void;
}) {
  return (
    <div role="group" aria-label="Collection file layout" className="flex items-center gap-1">
      {(["grid", "list"] as const).map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onChange(v)}
          aria-label={v === "grid" ? "Grid view" : "List view"}
          aria-pressed={view === v}
          className={cn("workspace-button workspace-icon", view === v && "workspace-toggle-selected")}
        >
          {v === "grid" ? (
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
              <rect x="4" y="4" width="7" height="7" rx="1.5" />
              <rect x="13" y="4" width="7" height="7" rx="1.5" />
              <rect x="4" y="13" width="7" height="7" rx="1.5" />
              <rect x="13" y="13" width="7" height="7" rx="1.5" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          )}
        </button>
      ))}
    </div>
  );
}

function DropZoneEmpty({
  onUpload,
  onNewFolder,
}: {
  onUpload: () => void;
  onNewFolder: () => void;
}) {
  return (
    <div className="workspace-panel flex flex-col items-center gap-3 px-5 py-12 text-center">
      <FolderMark size={44} />
      <div>
        <p className="font-heading text-[18px] font-semibold tracking-[-0.012em] text-heading">
          Drop files here to upload
        </p>
        <p className="mt-1.5 max-w-[360px] font-body text-[13.5px] leading-[1.55] text-muted">
          Drag anything in, or use the buttons below. You can also create folders to organise inside.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onUpload}
          className="workspace-button workspace-primary"
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4M7 9l5-5 5 5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
          </svg>
          Upload
        </button>
        <button
          type="button"
          onClick={onNewFolder}
          className="workspace-button"
        >
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 9.5h5l1.6-2H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10.5a1 1 0 0 1 1-1zM11.5 14.5h5M14 12v5" />
          </svg>
          New folder
        </button>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Add-files picker — choose existing files to drop into a manual collection   */
/* -------------------------------------------------------------------------- */
function AddFilesDialog({
  open,
  existingIds,
  onClose,
  onAdd,
}: {
  open: boolean;
  existingIds: Set<string>;
  onClose: () => void;
  onAdd: (ids: string[]) => Promise<void>;
}) {
  const reduceMotion = useReducedMotion();
  const [files, setFiles] = useState<BackendFile[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let live = true;
    void (async () => {
      await Promise.resolve();
      if (!live) return;
      setPicked(new Set());
      setQuery("");
      setFiles(null);
      try {
        const rows = await listFiles({});
        if (live) setFiles(rows);
      } catch {
        if (live) setFiles([]);
      }
    })();
    return () => { live = false; };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const available = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (files ?? [])
      .filter((f) => !existingIds.has(f.id))
      .filter((f) => (q ? f.name.toLowerCase().includes(q) : true));
  }, [files, existingIds, query]);

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const confirm = async () => {
    if (picked.size === 0) return;
    setBusy(true);
    await onAdd([...picked]);
    setBusy(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[75]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
            onClick={onClose}
            className="absolute inset-0 bg-bg/70 backdrop-blur-md"
          />
          <div className="absolute inset-0 grid place-items-center px-4">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Add files to collection"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.99 }}
              transition={{ duration: 0.22, ease: EASE }}
              className={cn(
                "flex max-h-[80vh] w-[94%] max-w-[560px] flex-col overflow-hidden rounded-2xl",
                "border border-line bg-surface",
                "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_7%,transparent)_inset,0_28px_60px_-22px_rgba(0,0,0,0.55)]",
              )}
            >
              <div className="px-6 pt-6">
                <p className="text-sm font-semibold text-heading">
                  Add files
                </p>
                <h2 className="mt-2 font-heading text-[20px] font-semibold tracking-[-0.018em] text-heading">
                  Choose files to add
                </h2>
              </div>

              <div className="px-6 pt-4">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search your files…"
                  className="workspace-text-input w-full placeholder:text-muted"
                />
              </div>

              <div className="mt-3 min-h-[180px] flex-1 overflow-y-auto px-3 pb-2">
                {files === null ? (
                  <div className="grid min-h-[180px] place-items-center">
                    <Spinner size={24} />
                  </div>
                ) : available.length === 0 ? (
                  <div className="grid min-h-[180px] place-items-center px-6 text-center">
                    <p className="font-body text-[13.5px] text-muted">
                      {query ? "No files match that search." : "Every file is already in this collection."}
                    </p>
                  </div>
                ) : (
                  <ul className="flex flex-col">
                    {available.map((f) => {
                      const item = backendToFileItem(f);
                      const checked = picked.has(f.id);
                      return (
                        <li key={f.id}>
                          <button
                            type="button"
                            onClick={() => toggle(f.id)}
                            className={cn(
                              "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left outline-none",
                              "transition-colors duration-150 hover:bg-card",
                              checked && "bg-card",
                            )}
                          >
                            <span
                              aria-hidden
                              className={cn(
                                "grid h-[18px] w-[18px] shrink-0 place-items-center rounded-[5px] border transition-colors",
                                checked
                                  ? "border-accent bg-accent text-accent-on"
                                  : "border-line-strong text-transparent",
                              )}
                            >
                              <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
                                <path d="M5 12l5 5 9-11" />
                              </svg>
                            </span>
                            <FileGlyph name={item.name} mime={item.mime} size={30} thumbUrl={item.thumbUrl} />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-mono text-[13px] text-heading">
                                {f.name}
                              </span>
                              <span className="block font-mono text-[11px] text-muted">
                                {formatBytes(Number(f.size ?? 0))}
                              </span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-line/80 bg-bg/60 px-5 py-3.5">
                <span className="font-mono text-[12px] text-muted">
                  {picked.size} selected
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onClose}
                    className="workspace-button workspace-quiet"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={picked.size === 0 || busy}
                    onClick={() => void confirm()}
                    className="workspace-button workspace-primary"
                  >
                    {busy && <Spinner size={14} className="text-accent-on" />}
                    Add{picked.size > 0 ? ` ${picked.size}` : ""}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

/* -------------------------------------------------------------------------- */
/* Coming-soon placeholder (Shared, Settings until their phases land)          */
/* -------------------------------------------------------------------------- */
export function ComingSoonView({
  eyebrow,
  title,
  accentWord,
  note,
}: {
  eyebrow: string;
  title: string;
  accentWord: string;
  note: string;
}) {
  return (
    <section>
      <ViewHeader title={[title, accentWord].filter(Boolean).join(" ")} description={eyebrow} />
      <EmptyState
        title="Coming very soon."
        note={note}
        glyph={
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="8.25" />
            <path d="M12 7.5V12l3 1.8" />
          </svg>
        }
      />
    </section>
  );
}
