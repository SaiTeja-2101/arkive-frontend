"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Bell, FolderCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  addFileToCollection,
  apiFetch,
  createCollection,
  deleteFile,
  downloadFile,
  getStorage,
  markFileOpened,
  renameFile,
  type BackendCollection,
  type BackendCollectionSummary,
  type BackendFile,
  type BackendSuggestion,
  type StorageUsage,
} from "@/lib/api";
import { sha256Hex } from "@/lib/sha256";
import { useLocalStorageState } from "@/lib/use-local-storage-state";
import { Sidebar } from "./Sidebar";
import { CommandPalette } from "./CommandPalette";
import { UploadSheet } from "./UploadSheet";
import { CreateCollectionDialog } from "./CreateCollectionDialog";
import { DuplicateReviewModal } from "./DuplicateReviewModal";
import { FileDetailModal } from "./FileDetailModal";
import { ShareDialog } from "./ShareDialog";
import { RenameDialog } from "./RenameDialog";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  backendToFileItem,
  formatBytes,
  guessCollection,
  kindForName,
  recencyTs,
  type FileItem,
  type UploadJob,
} from "./data";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* Active destination derived from the URL — the sidebar highlight + TopBar.   */
/* -------------------------------------------------------------------------- */
function activeFromPath(pathname: string): string {
  if (pathname === "/dashboard") return "home";
  if (pathname === "/dashboard/search") return "search";
  if (pathname.startsWith("/dashboard/recent")) return "recent";
  if (pathname.startsWith("/dashboard/collections")) return "collections";
  if (pathname.startsWith("/dashboard/shared")) return "shared";
  if (pathname.startsWith("/dashboard/trash")) return "trash";
  if (pathname.startsWith("/dashboard/settings")) return "settings";
  if (pathname.startsWith("/dashboard/ask")) return "ask";
  return "home";
}

/* -------------------------------------------------------------------------- */
/* Upload lifecycle hook — real backend wiring.                                */
/* -------------------------------------------------------------------------- */
type UploadUrlResponse =
  | { duplicate: true; file: BackendFile }
  | {
      duplicate: false;
      file: BackendFile;
      signedUrl: string;
      storagePath: string;
    };

const POLL_INTERVAL_MS = 1500;
const POLL_TIMEOUT_MS = 5 * 60 * 1000;

async function pollUntilTerminal(fileId: string, signal: AbortSignal): Promise<BackendFile | null> {
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (Date.now() < deadline && !signal.aborted) {
    try {
      const { file } = await apiFetch<{ file: BackendFile }>(
        `/api/files/${fileId}`,
        { signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]) },
      );
      if (file.status === "ready" || file.status === "failed") return file;
    } catch (err) {
      if (!signal.aborted) console.warn("[poll] transient error", err);
    }
    if (!signal.aborted) await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  return null;
}

function useUploadLifecycle({
  onComplete,
  onSettledInCollection,
}: {
  onComplete: (file: BackendFile, trackAutoCollection: boolean) => void;
  onSettledInCollection?: (fileId: string, collectionId: string) => void;
}) {
  const [uploads, setUploads] = useState<UploadJob[]>([]);
  const xhrsRef = useRef(new Map<string, XMLHttpRequest>());
  const active = useRef(new Map<string, AbortController>());
  const pending = useRef(new Map<string, {
    file: File;
    collectionId?: string;
    committedId?: string;
    reservationId?: string;
  }>());
  const onCompleteRef = useRef(onComplete);
  const onSettledRef = useRef(onSettledInCollection);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);
  useEffect(() => {
    onSettledRef.current = onSettledInCollection;
  }, [onSettledInCollection]);

  useEffect(() => {
    const operations = active.current;
    const requests = xhrsRef.current;
    const files = pending.current;
    return () => {
      operations.forEach((controller) => controller.abort());
      requests.forEach((xhr) => xhr.abort());
      files.clear();
    };
  }, []);

  const updateJob = useCallback((id: string, patch: Partial<UploadJob>) => {
    setUploads((prev) => prev.map((u) => (u.id === id ? { ...u, ...patch } : u)));
  }, []);

  const removeJob = useCallback((id: string) => {
    setUploads((prev) => prev.filter((u) => u.id !== id));
  }, []);

  const runUpload = useCallback(async (jobId: string) => {
    const work = pending.current.get(jobId);
    if (!work || active.current.has(jobId)) return;
    const controller = new AbortController();
    active.current.set(jobId, controller);
    const { signal } = controller;
    const { file, collectionId } = work;
    const step = file.type.startsWith("image/") ? "reading"
      : /^(audio|video)\//.test(file.type) ? "transcribing" : "extracting";
    try {
      updateJob(jobId, { stage: work.committedId ? "processing" : "uploading", step, progress: work.committedId ? 100 : 0, message: undefined });
      if (work.committedId) {
        await apiFetch(`/api/files/${work.committedId}/retry`, { method: "POST", signal });
      } else {
        const sha256 = await sha256Hex(file);
        const mime = file.type || "application/octet-stream";
        const init = await apiFetch<UploadUrlResponse>("/api/files/upload-url", {
          method: "POST",
          body: JSON.stringify({ name: file.name, mime, size: file.size, sha256 }),
          signal,
        });
        if (!init.duplicate) {
          work.reservationId = init.file.id;
          await new Promise<void>((resolve, reject) => {
            signal.throwIfAborted();
            const xhr = new XMLHttpRequest();
            xhrsRef.current.set(jobId, xhr);
            const abort = () => xhr.abort();
            signal.addEventListener("abort", abort, { once: true });
            xhr.onloadend = () => {
              xhrsRef.current.delete(jobId);
              signal.removeEventListener("abort", abort);
            };
            xhr.upload.onprogress = (event) => {
              if (event.lengthComputable && event.total > 0) updateJob(jobId, { progress: (event.loaded / event.total) * 100 });
            };
            xhr.onload = () => xhr.status >= 200 && xhr.status < 300
              ? resolve()
              : reject(new Error(`upload_http_${xhr.status}`));
            xhr.onerror = () => reject(new Error("upload_network_error"));
            xhr.onabort = () => reject(new Error("upload_aborted"));
            xhr.ontimeout = () => reject(new Error("upload_timeout"));
            xhr.open("PUT", init.signedUrl);
            xhr.timeout = 5 * 60 * 1000;
            xhr.setRequestHeader("Content-Type", mime);
            xhr.send(file);
          });

          await apiFetch("/api/files/commit", {
            method: "POST", body: JSON.stringify({ fileId: init.file.id }), signal,
          });
        }
        work.committedId = init.file.id;
      }

      updateJob(jobId, { stage: "processing", step, progress: 100 });
      const finalFile = await pollUntilTerminal(work.committedId, signal);
      if (signal.aborted) return;
      if (!finalFile) {
        updateJob(jobId, { stage: "error", message: "Processing is taking longer than expected." });
        return;
      }
      if (finalFile.status === "failed") {
        updateJob(jobId, { stage: "error", message: "Processing failed." });
        return;
      }

      updateJob(jobId, { stage: "ready", step: undefined, progress: 100, searchIndex: finalFile.searchIndex });
      onCompleteRef.current(finalFile, work.reservationId === finalFile.id);
      if (collectionId) onSettledRef.current?.(finalFile.id, collectionId);
      pending.current.delete(jobId);
      window.setTimeout(() => removeJob(jobId), 2400);
    } catch (err) {
      if (signal.aborted) return;
      console.error("upload failed", err);
      updateJob(jobId, { stage: "error", message: work.committedId ? "Could not check processing." : "Upload could not finish." });
    } finally {
      active.current.delete(jobId);
    }
  }, [removeJob, updateJob]);

  const uploadOne = useCallback((file: File, jobId: string, collectionId?: string) => {
    pending.current.set(jobId, { file, collectionId });
    void runUpload(jobId);
  }, [runUpload]);

  const retryUpload = useCallback((jobId: string) => { void runUpload(jobId); }, [runUpload]);

  const addFiles = useCallback(
    (files: File[], collectionId?: string) => {
      const baseId = Date.now();
      const newJobs: UploadJob[] = files.map((f, i) => ({
        id: `up-${baseId}-${i}-${Math.random().toString(36).slice(2, 7)}`,
        name: f.name,
        kind: kindForName(f.name),
        size: formatBytes(f.size),
        bytes: f.size,
        stage: "uploading",
        progress: 0,
        collection: guessCollection(f.name),
        addedAt: Date.now(),
      }));
      setUploads((prev) => [...newJobs, ...prev]);
      newJobs.forEach((job, i) => uploadOne(files[i], job.id, collectionId));
    },
    [uploadOne],
  );

  const cancelUpload = useCallback(
    (id: string) => {
      active.current.get(id)?.abort();
      pending.current.delete(id);
      removeJob(id);
    },
    [removeJob],
  );

  const clearCompleted = useCallback(() => {
    setUploads((prev) => prev.filter((u) => u.stage !== "ready"));
  }, []);

  return { uploads, addFiles, cancelUpload, retryUpload, clearCompleted };
}

type AutoCollection = Pick<BackendCollection, "id" | "name">;
type AutoCollectionStatus =
  | { status: "assigned"; collection: AutoCollection }
  | { status: "pending" | "unavailable" };

async function waitForAutoCollection(fileId: string, signal: AbortSignal): Promise<AutoCollection | null> {
  const lifetime = AbortSignal.any([signal, AbortSignal.timeout(5 * 60_000)]);
  while (!lifetime.aborted) {
    try {
      const assignment = await apiFetch<AutoCollectionStatus>(`/api/files/${fileId}/auto-collection`, {
        signal: AbortSignal.any([lifetime, AbortSignal.timeout(10_000)]),
      });
      if (assignment.status === "assigned") return assignment.collection;
      if (assignment.status === "unavailable") return null;
    } catch (error) {
      if (error instanceof Error && ["not_found", "missing_token", "invalid_token"].includes(error.message)) return null;
    }
    if (!lifetime.aborted) await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  return null;
}

type CategorizedNotice = {
  fileId: string;
  fileName: string;
  collection: AutoCollection;
};

function CategorizedToast({
  notice,
  dismiss,
  onOpen,
}: {
  notice: CategorizedNotice;
  dismiss: (id: string) => void;
  onOpen: (id: string) => void;
}) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (hovered || focused) return;
    const timer = window.setTimeout(() => dismiss(notice.fileId), 10_000);
    return () => window.clearTimeout(timer);
  }, [dismiss, notice.fileId, hovered, focused]);

  return (
    <Link
      href={`/dashboard/collections/${notice.collection.id}`}
      prefetch={false}
      onNavigate={() => onOpen(notice.fileId)}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      className="pointer-events-auto flex w-full gap-3 rounded-xl border border-line bg-surface px-4 py-3.5 shadow-lg transition-colors hover:border-accent-border hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-subtle text-accent">
        <FolderCheck size={17} aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <div role="status">
          <p className="truncate text-sm font-semibold text-heading">Auto-categorized into {notice.collection.name}</p>
          <p className="truncate text-xs text-fg" title={notice.fileName}>{notice.fileName}</p>
        </div>
        <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-accent">
          Open folder <ArrowRight size={13} aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

/* -------------------------------------------------------------------------- */
/* TopBar                                                                      */
/* -------------------------------------------------------------------------- */
function TopBar({
  active,
  onUpload,
  onOpenMobileMenu,
}: {
  active: string;
  onUpload: () => void;
  onOpenMobileMenu?: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const label =
    active === "home"
      ? "Home"
      : active.charAt(0).toUpperCase() + active.slice(1).replace("-", " ");

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: EASE }}
      className={cn(
        "sticky top-0 z-20 flex h-[60px] items-center justify-between gap-3",
        "border-b border-line/70 bg-bg/85 backdrop-blur-xl",
        "px-4 sm:px-8 md:px-12",
      )}
    >
      <div className="flex items-center gap-2.5">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open menu"
            className={cn(
              "md:hidden inline-grid h-9 w-9 place-items-center rounded-md outline-none",
              "text-fg transition-colors duration-150",
              "hover:bg-card hover:text-heading",
              "focus-visible:ring-2 focus-visible:ring-accent/40",
            )}
          >
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round">
              <path d="M4 7h16M4 12h16M4 17h16" />
            </svg>
          </button>
        )}
        <span className="font-mono text-[12px] uppercase tracking-[0.2em] text-muted">
          Workspace
        </span>
        <span aria-hidden className="text-muted">
          /
        </span>
        <span className="font-mono text-[12px] uppercase tracking-[0.2em] text-heading">
          {label}
        </span>

        <span aria-hidden className="ml-4 inline-flex items-center gap-1.5 font-mono text-[11.5px] text-muted">
          <span className="relative h-1.5 w-1.5">
            <span className="absolute inset-0 rounded-full bg-accent" />
            <span className="absolute inset-0 animate-ping rounded-full bg-accent/60" />
          </span>
          synced
        </span>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Notifications"
          className={cn(
            "relative inline-grid h-9 w-9 place-items-center rounded-full outline-none",
            "text-muted transition-colors duration-200",
            "hover:bg-card hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/40",
          )}
        >
          <Bell size={16} strokeWidth={1.6} />
          <span aria-hidden className="absolute right-[8px] top-[8px] h-1.5 w-1.5 rounded-full bg-accent" />
        </button>

        <motion.button
          type="button"
          onClick={onUpload}
          whileHover={reduceMotion ? undefined : { y: -1 }}
          whileTap={reduceMotion ? undefined : { y: 0, scale: 0.985 }}
          transition={{ duration: 0.18, ease: EASE }}
          className={cn(
            "inline-flex h-9 items-center gap-2 rounded-full bg-accent px-4 outline-none",
            "font-body text-[13.5px] font-medium tracking-[-0.005em] text-accent-on",
            "shadow-[0_1px_0_rgba(255,255,255,0.12)_inset,0_1px_2px_rgba(0,0,0,0.16),0_6px_14px_-6px_rgba(0,0,0,0.22)]",
            "transition-[background-color,box-shadow] duration-200 hover:bg-accent-hover",
            "focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
          )}
        >
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4M7 9l5-5 5 5" />
            <path d="M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" opacity={0.7} />
          </svg>
          Upload
        </motion.button>
      </div>
    </motion.div>
  );
}

/* -------------------------------------------------------------------------- */
/* Floating upload status pill                                                 */
/* -------------------------------------------------------------------------- */
function UploadStatusPill({
  uploads,
  onReopen,
}: {
  uploads: UploadJob[];
  onReopen: () => void;
}) {
  const reduceMotion = useReducedMotion();
  const active = uploads.filter((u) => u.stage !== "ready");
  if (active.length === 0) return null;

  const overall =
    uploads.reduce((acc, u) => {
      if (u.stage === "ready") return acc + 100;
      if (u.stage === "processing") return acc + 100;
      return acc + u.progress;
    }, 0) / Math.max(1, uploads.length);

  const ready = uploads.filter((u) => u.stage === "ready").length;
  const inflight = uploads.length - ready;

  return (
    <motion.button
      type="button"
      onClick={onReopen}
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
      transition={{ duration: 0.28, ease: EASE }}
      className={cn(
        "fixed bottom-6 right-6 z-40 inline-flex items-center gap-3 rounded-full pl-3 pr-4 py-2 outline-none",
        "border border-line bg-surface",
        "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_6%,transparent)_inset,0_18px_36px_-18px_rgba(0,0,0,0.5),0_36px_60px_-28px_rgba(0,0,0,0.55)]",
        "transition-colors duration-200 hover:border-line-strong",
        "focus-visible:ring-2 focus-visible:ring-accent/40",
      )}
    >
      <span aria-hidden className="relative h-7 w-7">
        <svg viewBox="0 0 28 28" width="28" height="28">
          <circle cx="14" cy="14" r="11" fill="none" stroke="var(--line)" strokeWidth="2" />
          <motion.circle
            cx="14"
            cy="14"
            r="11"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 11}
            initial={false}
            animate={{ strokeDashoffset: 2 * Math.PI * 11 * (1 - Math.min(1, overall / 100)) }}
            transition={{ duration: 0.25, ease: EASE }}
            transform="rotate(-90 14 14)"
          />
        </svg>
      </span>
      <span className="text-left leading-tight">
        <span className="block font-body text-[13px] font-medium tracking-[-0.005em] text-heading">
          {inflight > 0 ? `Uploading ${inflight} file${inflight === 1 ? "" : "s"}…` : "Finishing up…"}
        </span>
        <span className="block font-mono text-[11px] text-muted">
          {ready}/{uploads.length} ready · tap to view
        </span>
      </span>
    </motion.button>
  );
}

/* -------------------------------------------------------------------------- */
/* Dashboard context — shared across every workspace route                     */
/* -------------------------------------------------------------------------- */
export type DashboardContextValue = {
  user: { name: string; email: string; firstName: string; avatarUrl?: string | null };
  files: FileItem[];
  homeFiles: FileItem[];
  collections: BackendCollectionSummary[];
  suggestions: BackendSuggestion[];
  storage: StorageUsage | null;
  uploads: UploadJob[];
  sharedReloadKey: number;
  openFile: (file: FileItem) => void;
  recordOpenedFile: (file: FileItem) => void;
  downloadFile: (file: FileItem) => void;
  /** Open the public copy-link share dialog for a file. */
  openShare: (file: FileItem) => void;
  /** Open the rename dialog for a file. */
  openRename: (file: FileItem) => void;
  /** Ask to delete a file (opens the move-to-Trash confirm dialog). */
  requestDelete: (file: FileItem) => void;
  openCollection: (collectionId: string) => void;
  goToCollections: () => void;
  openUpload: () => void;
  openCreateCollection: (parentId?: string) => void;
  openPalette: (seed?: string) => void;
  addFiles: (files: File[]) => void;
  /** Upload files straight into a folder (collection). */
  uploadToCollection: (files: File[], collectionId: string) => void;
  /** Upload a whole folder (webkitdirectory) under a target folder, recreating its tree. */
  uploadFolderToCollection: (files: File[], parentCollectionId: string) => Promise<void>;
  cancelUpload: (id: string) => void;
  reviewDuplicate: (s: BackendSuggestion) => void;
  refetchCollections: () => Promise<void>;
  refetchSuggestions: () => Promise<void>;
  refetchStorage: () => Promise<void>;
  onFileDeleted: (id: string) => void;
  bumpSharedReload: () => void;
  /** Increments on any folder mutation so an open folder page reloads live. */
  collectionsVersion: number;
  notifyCollectionsChanged: () => void;
  /** Increments on any per-file mutation (rename / delete) for live list reloads. */
  filesVersion: number;
};

const DashboardContext = createContext<DashboardContextValue | null>(null);

export function useDashboard(): DashboardContextValue {
  const ctx = useContext(DashboardContext);
  if (!ctx) throw new Error("useDashboard must be used within <DashboardChrome>");
  return ctx;
}

/**
 * Like {@link useDashboard} but returns null instead of throwing when used
 * outside the workspace provider (e.g. the Ask chrome). Surfaces that can be
 * mounted in either place — the file viewer — use this to degrade gracefully.
 */
export function useDashboardOptional(): DashboardContextValue | null {
  return useContext(DashboardContext);
}

/* -------------------------------------------------------------------------- */
/* DashboardChrome — persistent layout for every /dashboard/* workspace route  */
/* -------------------------------------------------------------------------- */
export function DashboardChrome({
  user,
  initialFiles,
  initialCollections = [],
  initialSuggestions = [],
  children,
}: {
  user: { name: string; email: string; firstName: string; avatarUrl?: string | null };
  initialFiles: FileItem[];
  initialCollections?: BackendCollectionSummary[];
  initialSuggestions?: BackendSuggestion[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const active = activeFromPath(pathname);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteSeed, setPaletteSeed] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  // When the New-collection dialog is opened for a subfolder, the parent id.
  const [collectionParent, setCollectionParent] = useState<string | undefined>(undefined);
  // Bumped on any folder mutation so an open folder page reloads live.
  const [collectionsVersion, setCollectionsVersion] = useState(0);
  const notifyCollectionsChanged = useCallback(
    () => setCollectionsVersion((v) => v + 1),
    [],
  );
  // Bumped on any per-file mutation (rename / delete) so views holding their
  // own local file lists (Recent / Shared / Collection-detail) reload live.
  const [filesVersion, setFilesVersion] = useState(0);
  const notifyFilesChanged = useCallback(
    () => setFilesVersion((v) => v + 1),
    [],
  );
  // Global file-action overlays (kebab + viewer share / rename / delete-confirm).
  const [shareTarget, setShareTarget] = useState<FileItem | null>(null);
  const [renameTarget, setRenameTarget] = useState<FileItem | null>(null);
  const [renameBusy, setRenameBusy] = useState(false);
  const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<FileItem | null>(null);
  const [confirmDeleteBusy, setConfirmDeleteBusy] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useLocalStorageState(
    "arkive.sidebar.collapsed",
    false,
  );
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);

  const [collections, setCollections] =
    useState<BackendCollectionSummary[]>(initialCollections);
  const collectionsRequest = useRef(0);
  const refetchCollections = useCallback(async () => {
    const request = ++collectionsRequest.current;
    try {
      const body = await apiFetch<{ collections: BackendCollectionSummary[] }>(
        "/api/collections",
      );
      if (request === collectionsRequest.current) setCollections(body.collections ?? []);
    } catch {
      /* best-effort */
    }
  }, []);

  const [suggestions, setSuggestions] =
    useState<BackendSuggestion[]>(initialSuggestions);
  const [dupReview, setDupReview] = useState<BackendSuggestion | null>(null);
  const refetchSuggestions = useCallback(async () => {
    try {
      const body = await apiFetch<{ suggestions: BackendSuggestion[] }>(
        "/api/suggestions",
      );
      setSuggestions(body.suggestions ?? []);
    } catch {
      /* best-effort */
    }
  }, []);

  const [files, setFiles] = useState<FileItem[]>(initialFiles);
  const [storage, setStorage] = useState<StorageUsage | null>(null);
  const [sharedReloadKey, setSharedReloadKey] = useState(0);
  const refetchStorage = useCallback(async () => {
    try {
      setStorage(await getStorage());
    } catch {
      /* best-effort */
    }
  }, []);
  useEffect(() => {
    void refetchStorage();
  }, [refetchStorage]);

  const [fileDetail, setFileDetail] = useState<FileItem | null>(null);
  const [categorizedNotices, setCategorizedNotices] = useState<CategorizedNotice[]>([]);
  const categoryWatches = useRef(new Map<string, AbortController>());

  useEffect(() => {
    const watches = categoryWatches.current;
    return () => {
      watches.forEach((controller) => controller.abort());
      watches.clear();
    };
  }, []);

  const dismissCategorizedNotice = useCallback((id: string) => {
    setCategorizedNotices((current) => current.filter((notice) => notice.fileId !== id));
  }, []);
  const openCategorizedCollection = useCallback((fileId: string) => {
    setUploadOpen(false);
    dismissCategorizedNotice(fileId);
  }, [dismissCategorizedNotice]);

  const downloadFileItem = useCallback((file: FileItem) => {
    void downloadFile(file.id);
  }, []);

  const recordOpenedFile = useCallback((file: FileItem) => {
    const nowIso = new Date().toISOString();
    setFiles((prev) => {
      const exists = prev.some((f) => f.id === file.id);
      if (exists) {
        return prev.map((f) =>
          f.id === file.id
            ? { ...f, lastOpenedAt: nowIso, opened: "just now" }
            : f,
        );
      }
      // Opened from a collection / search and not in the Home list yet — add it
      // so it shows up in Recent and the Home "recently opened" surface too.
      return [{ ...file, lastOpenedAt: nowIso, opened: "just now" }, ...prev];
    });
    void markFileOpened(file.id).catch(() => {});
  }, []);

  const openFile = useCallback((file: FileItem) => {
    setFileDetail(file);
    recordOpenedFile(file);
  }, [recordOpenedFile]);

  const openCollection = useCallback(
    (collectionId: string) => {
      router.push(`/dashboard/collections/${collectionId}`);
    },
    [router],
  );

  const homeFiles = useMemo(
    () => [...files].sort((a, b) => recencyTs(b) - recencyTs(a)),
    [files],
  );
  const recentCount = useMemo(
    () => files.filter((f) => f.lastOpenedAt).length,
    [files],
  );
  const collectionsTotal = useMemo(
    () => collections.reduce((sum, c) => sum + (c.fileCount ?? 0), 0),
    [collections],
  );

  const onFileDeleted = useCallback(
    (id: string) => {
      categoryWatches.current.get(id)?.abort();
      dismissCategorizedNotice(id);
      setFiles((prev) => prev.filter((f) => f.id !== id));
      void refetchCollections();
      void refetchSuggestions();
      void refetchStorage();
      notifyFilesChanged();
    },
    [dismissCategorizedNotice, refetchCollections, refetchSuggestions, refetchStorage, notifyFilesChanged],
  );

  // Reflect a rename everywhere the file might be showing right now: the Home /
  // Recent list, the open viewer, and (via filesVersion) the per-view lists.
  const onFileRenamed = useCallback(
    (id: string, name: string) => {
      setFiles((prev) => prev.map((f) => (f.id === id ? { ...f, name } : f)));
      setFileDetail((prev) => (prev && prev.id === id ? { ...prev, name } : prev));
      notifyFilesChanged();
    },
    [notifyFilesChanged],
  );

  // Kebab / viewer actions → open the matching global dialog.
  const openShare = useCallback((file: FileItem) => setShareTarget(file), []);
  const openRename = useCallback((file: FileItem) => setRenameTarget(file), []);
  const requestDelete = useCallback(
    (file: FileItem) => setConfirmDeleteTarget(file),
    [],
  );

  const handleConfirmDelete = useCallback(async () => {
    const target = confirmDeleteTarget;
    if (!target) return;
    setConfirmDeleteBusy(true);
    try {
      await deleteFile(target.id);
      onFileDeleted(target.id);
      // If the file is open in the viewer, close it.
      setFileDetail((prev) => (prev && prev.id === target.id ? null : prev));
      setConfirmDeleteTarget(null);
    } catch (e) {
      console.error("delete file failed", e);
    } finally {
      setConfirmDeleteBusy(false);
    }
  }, [confirmDeleteTarget, onFileDeleted]);

  const handleRenameSave = useCallback(
    async (name: string) => {
      const target = renameTarget;
      if (!target) return;
      setRenameBusy(true);
      try {
        await renameFile(target.id, name);
        onFileRenamed(target.id, name);
        setRenameTarget(null);
      } catch (e) {
        console.error("rename file failed", e);
      } finally {
        setRenameBusy(false);
      }
    },
    [renameTarget, onFileRenamed],
  );

  const openPalette = useCallback((seed = "") => {
    setPaletteSeed(seed);
    setPaletteOpen(true);
  }, []);

  const watchAutoCollection = useCallback((file: BackendFile) => {
    const watches = categoryWatches.current;
    if (watches.has(file.id)) return;
    const controller = new AbortController();
    watches.set(file.id, controller);
    void (async () => {
      try {
        const collection = file.collections?.find((member) => member.kind === "auto")
          ?? await waitForAutoCollection(file.id, controller.signal);
        if (!collection || controller.signal.aborted) return;
        const membership = { collection: collection.name, autoCollectionId: collection.id };
        setFiles((current) => current.map((item) => item.id === file.id ? { ...item, ...membership } : item));
        setFileDetail((current) => current?.id === file.id ? { ...current, ...membership } : current);
        void refetchCollections();
        notifyCollectionsChanged();
        notifyFilesChanged();
        setCategorizedNotices((current) => [
          ...current.filter((notice) => notice.fileId !== file.id).slice(-2),
          { fileId: file.id, fileName: file.name, collection },
        ]);
      } finally {
        if (watches.get(file.id) === controller) watches.delete(file.id);
      }
    })();
  }, [refetchCollections, notifyCollectionsChanged, notifyFilesChanged]);

  const handleUploadComplete = useCallback(
    (file: BackendFile, trackAutoCollection: boolean) => {
      setFiles((prev) => [backendToFileItem(file), ...prev.filter((item) => item.id !== file.id)]);
      if (trackAutoCollection) watchAutoCollection(file);
      else void refetchCollections();
      void refetchSuggestions();
      void refetchStorage();
      [4000, 12000, 30000].forEach((delay) => {
        window.setTimeout(() => { void refetchSuggestions(); }, delay);
      });
    },
    [watchAutoCollection, refetchCollections, refetchSuggestions, refetchStorage],
  );

  const { uploads, addFiles, cancelUpload, retryUpload, clearCompleted } = useUploadLifecycle({
    onComplete: handleUploadComplete,
    onSettledInCollection: (fileId, collectionId) => {
      void (async () => {
        try {
          await addFileToCollection(collectionId, fileId);
        } catch (e) {
          console.error("add uploaded file to folder failed", e);
        }
        void refetchCollections();
        notifyCollectionsChanged();
      })();
    },
  });

  const handleCreateCollection = useCallback(
    (name: string) => {
      void (async () => {
        try {
          await createCollection(name, collectionParent);
          await refetchCollections();
          notifyCollectionsChanged();
        } catch (e) {
          console.error("create collection failed", e);
        }
      })();
    },
    [refetchCollections, collectionParent, notifyCollectionsChanged],
  );

  // Upload files straight into a folder.
  const uploadToCollection = useCallback(
    (uploadFiles: File[], collectionId: string) => {
      addFiles(uploadFiles, collectionId);
    },
    [addFiles],
  );

  // Upload a whole folder (webkitdirectory): recreate the directory tree as
  // nested manual folders under `parentCollectionId`, then upload each file
  // into its deepest folder.
  const uploadFolderToCollection = useCallback(
    async (uploadFiles: File[], parentCollectionId: string) => {
      const dirCache = new Map<string, string>();
      dirCache.set("", parentCollectionId);
      const ensureDir = async (dirPath: string): Promise<string> => {
        const cached = dirCache.get(dirPath);
        if (cached) return cached;
        const segs = dirPath.split("/");
        const folderName = segs[segs.length - 1];
        const parentPath = segs.slice(0, -1).join("/");
        const parentCol = await ensureDir(parentPath);
        const created = await createCollection(folderName, parentCol);
        dirCache.set(dirPath, created.id);
        return created.id;
      };

      const byDir = new Map<string, File[]>();
      for (const f of uploadFiles) {
        const rel =
          (f as File & { webkitRelativePath?: string }).webkitRelativePath ||
          f.name;
        const parts = rel.split("/");
        parts.pop(); // strip filename
        const dir = parts.join("/");
        const list = byDir.get(dir);
        if (list) list.push(f);
        else byDir.set(dir, [f]);
      }

      for (const [dir, fs] of byDir) {
        const colId = await ensureDir(dir);
        addFiles(fs, colId);
      }
      await refetchCollections();
      notifyCollectionsChanged();
    },
    [addFiles, refetchCollections, notifyCollectionsChanged],
  );

  // Global ⌘K (search) + ⌘J (Ask) + "/" (search) shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "j") {
        e.preventDefault();
        router.push("/dashboard/ask");
        return;
      }
      if (e.key === "/" && !paletteOpen && !uploadOpen && !collectionOpen) {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
        e.preventDefault();
        setPaletteOpen(true);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [paletteOpen, uploadOpen, collectionOpen, router]);

  const hasActiveUploads = useMemo(
    () => uploads.some((u) => u.stage !== "ready"),
    [uploads],
  );

  const ctx: DashboardContextValue = {
    user,
    files,
    homeFiles,
    collections,
    suggestions,
    storage,
    uploads,
    sharedReloadKey,
    openFile,
    recordOpenedFile,
    downloadFile: downloadFileItem,
    openShare,
    openRename,
    requestDelete,
    openCollection,
    goToCollections: () => router.push("/dashboard/collections"),
    openUpload: () => setUploadOpen(true),
    openCreateCollection: (parentId?: string) => {
      setCollectionParent(parentId);
      setCollectionOpen(true);
    },
    openPalette,
    addFiles: (f: File[]) => addFiles(f),
    uploadToCollection,
    uploadFolderToCollection,
    cancelUpload,
    reviewDuplicate: (s) => setDupReview(s),
    refetchCollections,
    refetchSuggestions,
    refetchStorage,
    onFileDeleted,
    bumpSharedReload: () => setSharedReloadKey((k) => k + 1),
    collectionsVersion,
    notifyCollectionsChanged,
    filesVersion,
  };

  return (
    <DashboardContext.Provider value={ctx}>
      <div className="min-h-screen bg-bg">
        <Sidebar
          active={active}
          onNavigate={(id) => {
            const route =
              id === "home" ? "/dashboard" : `/dashboard/${id}`;
            router.push(route);
          }}
          onOpenPalette={() => openPalette()}
          onPickFiles={(f) => addFiles(f)}
          onPickFolder={(f) => addFiles(f)}
          onCreateCollection={() => {
            setCollectionParent(undefined);
            setCollectionOpen(true);
          }}
          user={{ name: user.name, email: user.email }}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
          mobileOpen={sidebarMobileOpen}
          onMobileClose={() => setSidebarMobileOpen(false)}
          collectionsBadge={collectionsTotal > 0 ? String(collectionsTotal) : undefined}
          recentBadge={recentCount > 0 ? String(recentCount) : undefined}
          storage={
            storage
              ? { usedBytes: storage.usedBytes, quotaBytes: storage.quotaBytes }
              : undefined
          }
        />

        <main
          className={cn(
            "min-h-screen transition-[margin-left] duration-300 ease-out",
            sidebarCollapsed ? "md:ml-[64px]" : "md:ml-[256px]",
          )}
        >
          <TopBar
            active={active}
            onUpload={() => setUploadOpen(true)}
            onOpenMobileMenu={() => setSidebarMobileOpen(true)}
          />

          <div className={active === "search"
            ? "mx-auto w-full max-w-[1600px] px-4 pb-10 pt-7 sm:px-7 lg:px-9 lg:pt-9"
            : "mx-auto w-full max-w-[1180px] px-8 pb-32 pt-12 md:px-12 md:pt-16"}>
            {children}
          </div>
        </main>

        <CommandPalette
          open={paletteOpen}
          initialQuery={paletteSeed}
          collections={collections}
          onClose={() => setPaletteOpen(false)}
          onSelect={(result) => {
            if (result.kind === "file") {
              // Open the picked search result in the file viewer.
              openFile({
                id: result.file.id,
                name: result.file.name,
                kind: kindForName(result.file.name),
                size: formatBytes(result.file.size),
                opened: "just now",
                mime: result.file.mime,
              });
              return;
            }
            if (result.kind === "collection") {
              router.push(`/dashboard/collections/${result.id.replace(/^c-/, "")}`);
              return;
            }
            if (result.kind === "action" && result.id === "a-ask") {
              router.push("/dashboard/ask");
            }
            if (result.kind === "action" && result.id === "a-upload") {
              setUploadOpen(true);
            }
            if (result.kind === "action" && result.id === "a-new-collection") {
              setCollectionOpen(true);
            }
            if (result.kind === "action" && result.id === "a-settings") {
              router.push("/dashboard/settings");
            }
          }}
        />

        <UploadSheet
          open={uploadOpen}
          uploads={uploads}
          onClose={() => setUploadOpen(false)}
          onFiles={addFiles}
          onCancel={cancelUpload}
          onRetry={retryUpload}
          onClearCompleted={clearCompleted}
        />

        <CreateCollectionDialog
          open={collectionOpen}
          subfolder={collectionParent !== undefined}
          onClose={() => {
            setCollectionOpen(false);
            setCollectionParent(undefined);
          }}
          onCreate={handleCreateCollection}
        />

        <DuplicateReviewModal
          open={dupReview !== null}
          suggestion={dupReview}
          onClose={() => setDupReview(null)}
          onResolved={(deletedFileId) => {
            if (deletedFileId) {
              setFiles((prev) => prev.filter((f) => f.id !== deletedFileId));
            }
            void refetchSuggestions();
            void refetchCollections();
          }}
        />

        <FileDetailModal
          open={fileDetail !== null}
          file={fileDetail}
          onClose={() => setFileDetail(null)}
          collections={collections}
          onMembershipChanged={() => {
            void refetchCollections();
            setSharedReloadKey((k) => k + 1);
          }}
        />

        <ShareDialog
          open={shareTarget !== null}
          file={shareTarget}
          onClose={() => setShareTarget(null)}
          onChanged={() => setSharedReloadKey((k) => k + 1)}
        />

        <RenameDialog
          open={renameTarget !== null}
          currentName={renameTarget?.name ?? ""}
          busy={renameBusy}
          onSave={handleRenameSave}
          onClose={() => !renameBusy && setRenameTarget(null)}
        />

        <ConfirmDialog
          open={confirmDeleteTarget !== null}
          title="Move to Trash?"
          body={
            <>
              <span className="font-mono text-fg">{confirmDeleteTarget?.name}</span>{" "}
              will be moved to Trash. You can restore it later.
            </>
          }
          confirmLabel="Move to Trash"
          busy={confirmDeleteBusy}
          onConfirm={handleConfirmDelete}
          onClose={() => !confirmDeleteBusy && setConfirmDeleteTarget(null)}
        />

        <div className="pointer-events-none fixed inset-x-4 bottom-20 z-[90] flex max-w-sm flex-col gap-2 sm:left-auto sm:right-6 sm:w-80">
          {categorizedNotices.map((notice) => (
            <CategorizedToast key={notice.fileId} notice={notice} dismiss={dismissCategorizedNotice} onOpen={openCategorizedCollection} />
          ))}
        </div>
        <AnimatePresence>
          {!uploadOpen && hasActiveUploads && (
            <UploadStatusPill uploads={uploads} onReopen={() => setUploadOpen(true)} />
          )}
        </AnimatePresence>
      </div>
    </DashboardContext.Provider>
  );
}

export default DashboardChrome;
