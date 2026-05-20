"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiFetch, type BackendFile } from "@/lib/api";
import { sha256Hex } from "@/lib/sha256";
import { useLocalStorageState } from "@/lib/use-local-storage-state";
import { Sidebar, SIDEBAR_WIDTH, SIDEBAR_WIDTH_COLLAPSED } from "./Sidebar";
import { SearchHero } from "./SearchHero";
import { AISuggestions } from "./AISuggestions";
import { FileBrowser } from "./FileBrowser";
import { CommandPalette } from "./CommandPalette";
import { UploadSheet } from "./UploadSheet";
import { CreateCollectionDialog } from "./CreateCollectionDialog";
import {
  formatBytes,
  guessCollection,
  kindForName,
  type Collection,
  type FileItem,
  type UploadJob,
} from "./data";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* Upload lifecycle hook — real backend wiring                                 */
/*                                                                             */
/* Flow per file:                                                              */
/*   1. SHA-256 hash in browser                                                */
/*   2. POST /api/files/upload-url → { signedUrl, file } (or { duplicate })    */
/*   3. XHR PUT to signedUrl with the file (real progress events)              */
/*   4. POST /api/files/commit → mark status=ready                             */
/*   5. Surface the row via onComplete, then fade the in-flight tile           */
/* -------------------------------------------------------------------------- */
function backendToFileItem(row: BackendFile): FileItem {
  return {
    id: row.id,
    name: row.name,
    kind: kindForName(row.name),
    size: formatBytes(row.size),
    opened: "just now",
    collection: guessCollection(row.name),
  };
}

type UploadUrlResponse =
  | { duplicate: true; file: BackendFile }
  | {
      duplicate: false;
      file: BackendFile;
      signedUrl: string;
      storagePath: string;
    };

/* -------------------------------------------------------------------------- */
/* Poll /api/files/:id until status is no longer 'extracting' or 'uploaded'.   */
/* Returns the final row, or null if we time out. Caps total wait at 5 min so  */
/* a stuck job doesn't leave the UI tile spinning forever.                     */
/* -------------------------------------------------------------------------- */
const POLL_INTERVAL_MS = 1500;
const POLL_TIMEOUT_MS = 5 * 60 * 1000;

async function pollUntilTerminal(
  fileId: string,
): Promise<BackendFile | null> {
  const start = Date.now();
  while (Date.now() - start < POLL_TIMEOUT_MS) {
    await new Promise((r) => setTimeout(r, POLL_INTERVAL_MS));
    try {
      const { file } = await apiFetch<{ file: BackendFile }>(
        `/api/files/${fileId}`,
      );
      if (file.status === "ready" || file.status === "failed") return file;
    } catch (err) {
      console.warn("[poll] transient error", err);
    }
  }
  return null;
}

function useUploadLifecycle({
  onComplete,
}: {
  onComplete: (file: FileItem) => void;
}) {
  const [uploads, setUploads] = useState<UploadJob[]>([]);
  const xhrsRef = useRef<Map<string, XMLHttpRequest>>(new Map());
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    const xhrs = xhrsRef.current;
    return () => {
      xhrs.forEach((x) => x.abort());
      xhrs.clear();
    };
  }, []);

  const updateJob = useCallback(
    (id: string, patch: Partial<UploadJob>) => {
      setUploads((prev) =>
        prev.map((u) => (u.id === id ? { ...u, ...patch } : u)),
      );
    },
    [],
  );

  const removeJob = useCallback((id: string) => {
    setUploads((prev) => prev.filter((u) => u.id !== id));
  }, []);

  const uploadOne = useCallback(
    async (file: File, jobId: string) => {
      try {
        const sha256 = await sha256Hex(file);

        const init = await apiFetch<UploadUrlResponse>(
          "/api/files/upload-url",
          {
            method: "POST",
            body: JSON.stringify({
              name: file.name,
              mime: file.type || "application/octet-stream",
              size: file.size,
              sha256,
            }),
          },
        );

        if (init.duplicate) {
          updateJob(jobId, { stage: "ready", progress: 100 });
          onCompleteRef.current(backendToFileItem(init.file));
          window.setTimeout(() => removeJob(jobId), 1200);
          return;
        }

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhrsRef.current.set(jobId, xhr);
          xhr.upload.onprogress = (e) => {
            if (e.lengthComputable) {
              updateJob(jobId, { progress: (e.loaded / e.total) * 100 });
            }
          };
          xhr.onload = () => {
            xhrsRef.current.delete(jobId);
            if (xhr.status >= 200 && xhr.status < 300) resolve();
            else reject(new Error(`upload_http_${xhr.status}`));
          };
          xhr.onerror = () => {
            xhrsRef.current.delete(jobId);
            reject(new Error("upload_network_error"));
          };
          xhr.onabort = () => {
            xhrsRef.current.delete(jobId);
            reject(new Error("upload_aborted"));
          };
          xhr.open("PUT", init.signedUrl);
          xhr.setRequestHeader(
            "Content-Type",
            file.type || "application/octet-stream",
          );
          xhr.send(file);
        });

        const commit = await apiFetch<{ file: BackendFile }>(
          "/api/files/commit",
          {
            method: "POST",
            body: JSON.stringify({ fileId: init.file.id }),
          },
        );

        // Bytes are uploaded; backend has handed the file to the extraction
        // worker. Move the tile into the "processing" stage and poll until
        // status flips to ready or failed.
        updateJob(jobId, {
          stage: "processing",
          step: "extracting",
          progress: 100,
        });

        const finalFile = await pollUntilTerminal(commit.file.id);

        if (!finalFile || finalFile.status === "failed") {
          updateJob(jobId, { stage: "error" });
          return;
        }

        updateJob(jobId, { stage: "ready", step: undefined, progress: 100 });
        onCompleteRef.current(backendToFileItem(finalFile));
        window.setTimeout(() => removeJob(jobId), 1200);
      } catch (err) {
        if ((err as Error).message === "upload_aborted") return;
        console.error("upload failed", err);
        updateJob(jobId, { stage: "error" });
      }
    },
    [updateJob, removeJob],
  );

  const addFiles = useCallback(
    (files: File[]) => {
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
      newJobs.forEach((job, i) => uploadOne(files[i], job.id));
    },
    [uploadOne],
  );

  const cancelUpload = useCallback(
    (id: string) => {
      xhrsRef.current.get(id)?.abort();
      removeJob(id);
    },
    [removeJob],
  );

  const clearCompleted = useCallback(() => {
    setUploads((prev) => prev.filter((u) => u.stage !== "ready"));
  }, []);

  return { uploads, addFiles, cancelUpload, clearCompleted };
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

        <span
          aria-hidden
          className="ml-4 inline-flex items-center gap-1.5 font-mono text-[11.5px] text-muted"
        >
          <span className="relative h-1.5 w-1.5">
            <span className="absolute inset-0 rounded-full bg-accent" />
            <span className="absolute inset-0 animate-ping rounded-full bg-accent/60" />
          </span>
          synced 3s ago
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
          <span
            aria-hidden
            className="absolute right-[8px] top-[8px] h-1.5 w-1.5 rounded-full bg-accent"
          />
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
          <svg
            viewBox="0 0 24 24"
            width="14"
            height="14"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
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
/* Floating upload status pill — shown when sheet is closed mid-upload         */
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

  // Average progress of uploading jobs (processing counts as 100)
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
      {/* Progress ring */}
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
            animate={{
              strokeDashoffset:
                2 * Math.PI * 11 * (1 - Math.min(1, overall / 100)),
            }}
            transition={{ duration: 0.25, ease: EASE }}
            transform="rotate(-90 14 14)"
          />
        </svg>
      </span>
      <span className="text-left leading-tight">
        <span className="block font-body text-[13px] font-medium tracking-[-0.005em] text-heading">
          {inflight > 0
            ? `Uploading ${inflight} file${inflight === 1 ? "" : "s"}…`
            : "Finishing up…"}
        </span>
        <span className="block font-mono text-[11px] text-muted">
          {ready}/{uploads.length} ready · tap to view
        </span>
      </span>
    </motion.button>
  );
}

/* -------------------------------------------------------------------------- */
/* Shell                                                                       */
/* -------------------------------------------------------------------------- */
export function DashboardShell({
  user,
  initialFiles,
}: {
  user: { name: string; email: string; firstName: string };
  initialFiles: FileItem[];
}) {
  const router = useRouter();
  const [active, setActive] = useState("home");
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteSeed, setPaletteSeed] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);
  const [collectionOpen, setCollectionOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useLocalStorageState(
    "arkive.sidebar.collapsed",
    false,
  );
  const [sidebarMobileOpen, setSidebarMobileOpen] = useState(false);
  const [userCollections, setUserCollections] = useState<Collection[]>([]);
  const [files, setFiles] = useState<FileItem[]>(initialFiles);

  const openPalette = useCallback((seed = "") => {
    setPaletteSeed(seed);
    setPaletteOpen(true);
  }, []);

  const handleUploadComplete = useCallback((file: FileItem) => {
    setFiles((prev) => {
      const without = prev.filter((f) => f.id !== file.id);
      return [file, ...without];
    });
  }, []);

  const { uploads, addFiles, cancelUpload, clearCompleted } = useUploadLifecycle({
    onComplete: handleUploadComplete,
  });

  const handleCreateCollection = useCallback((name: string) => {
    const id = `uc-${Date.now()}`;
    const next: Collection = {
      id,
      name,
      fileCount: 0,
      size: "0 B",
      updated: "just now",
      hint: "your collection",
    };
    setUserCollections((prev) => [next, ...prev]);
  }, []);

  // Global ⌘K / Ctrl+K (search) + ⌘J / Ctrl+J (Ask Arkive page) shortcuts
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
        if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
          return;
        }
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

  return (
    <div className="min-h-screen bg-bg">
      <Sidebar
        active={active}
        onNavigate={(id) => {
          if (id === "ask") {
            router.push("/dashboard/ask");
            return;
          }
          setActive(id);
        }}
        onOpenPalette={() => openPalette()}
        onPickFiles={addFiles}
        onPickFolder={addFiles}
        onCreateCollection={() => setCollectionOpen(true)}
        user={{ name: user.name, email: user.email }}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={sidebarMobileOpen}
        onMobileClose={() => setSidebarMobileOpen(false)}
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

        <div className="mx-auto w-full max-w-[1180px] px-8 pb-32 pt-12 md:px-12 md:pt-16">
          <SearchHero
            greeting={user.firstName}
            onOpenPalette={openPalette}
          />

          <AISuggestions />

          <FileBrowser
            files={files}
            uploads={uploads}
            extraCollections={userCollections}
            onCancelUpload={cancelUpload}
          />
        </div>
      </main>

      <CommandPalette
        open={paletteOpen}
        initialQuery={paletteSeed}
        onClose={() => setPaletteOpen(false)}
        onSelect={(result) => {
          if (result.kind === "action" && result.id === "a-ask") {
            router.push("/dashboard/ask");
          }
          if (result.kind === "action" && result.id === "a-upload") {
            setUploadOpen(true);
          }
          if (result.kind === "action" && result.id === "a-new-collection") {
            setCollectionOpen(true);
          }
        }}
      />

      <UploadSheet
        open={uploadOpen}
        uploads={uploads}
        onClose={() => setUploadOpen(false)}
        onFiles={addFiles}
        onCancel={cancelUpload}
        onClearCompleted={clearCompleted}
      />

      <CreateCollectionDialog
        open={collectionOpen}
        onClose={() => setCollectionOpen(false)}
        onCreate={handleCreateCollection}
      />

      {/* Floating mini-status pill — shows when sheet closed but uploads still active */}
      <AnimatePresence>
        {!uploadOpen && hasActiveUploads && (
          <UploadStatusPill
            uploads={uploads}
            onReopen={() => setUploadOpen(true)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

export default DashboardShell;
