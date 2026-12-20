"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronRight, FileText, Folder, History, Image, Inbox, Pencil, Quote, RotateCcw, X } from "lucide-react";
import { apiFetch, type BackendCollection, type BackendFile } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useDashboard } from "./DashboardChrome";
import { FilePreview, PreviewLoading, PreviewMessage } from "./FilePreview";
import { SearchFilterMenu } from "./SearchFilterMenu";

type Review = Pick<BackendFile, "id" | "name" | "mime" | "size" | "status"> & {
  originalName: string;
  revision: number;
  state: "preparing" | "pending" | "approved" | "skipped";
  suggestedStem: string | null;
  evidence: string | null;
  updatedAt: string;
  hasUndo: boolean;
  filings: Pick<BackendCollection, "id" | "name" | "kind">[];
};
type Draft = { id: string; revision: number; stem: string; collection: string };
type Action = "approve" | "skip" | "reopen" | "undo";
type Tab = "queue" | "history";
type Notice = { text: string; undoId?: string; error?: boolean; reviewId?: string };

const errors: Record<string, string> = {
  invalid_input: "Enter a valid filename and try again.",
  invalid_name: "Enter a name that fits within 512 characters including the extension.",
  collection_unavailable: "That collection is unavailable. Choose another destination.",
  review_changed: "This file or review changed. Check its current name and filing before approving again.",
  undo_stale: "This file was edited after approval. Review its current name and collections in History.",
  undo_collection_deleted: "A collection needed for Undo was deleted. Review the file’s current filing in History.",
  undo_unavailable: "This decision is no longer available to undo.",
  not_found: "This upload is no longer available.",
};
const button = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-accent/60 disabled:cursor-not-allowed disabled:opacity-45";
const neutral = "border border-line bg-card text-heading hover:border-line-strong hover:bg-surface";
const primary = "bg-accent text-accent-on hover:bg-accent-hover";
const isArchived = (item: Review) => item.state === "approved" || item.state === "skipped";
const isPreparing = (item: Review) => item.state === "preparing" && item.status !== "failed";
const labelFor = (item: Review) => {
  if (item.state === "approved") return "Approved";
  if (item.state === "skipped") return "Skipped";
  if (isPreparing(item)) return "Preparing suggestion";
  return item.suggestedStem ? "Ready to review" : "Ready for a manual review";
};
const suffixOf = (name: string) => {
  const dot = name.lastIndexOf(".");
  return dot > 0 && dot < name.length - 1 ? name.slice(dot) : "";
};

export function UploadReview() {
  const { collections, filesVersion, openUpload, onReviewedFile } = useDashboard();
  const [items, setItems] = useState<Review[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [tab, setTab] = useState<Tab>("queue");
  const [selectedId, setSelectedId] = useState<string>();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>();
  const [notice, setNotice] = useState<Notice>();
  const [busy, setBusy] = useState(false);
  const [showPreview, setShowPreview] = useState(true);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const request = useRef(0);
  const updating = items?.some(isPreparing) ?? false;

  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;
    async function load() {
      if (inFlight) return;
      inFlight = true;
      const version = ++request.current;
      try {
        const result = await apiFetch<{ items: Review[] }>("/api/upload-reviews", {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]),
          cache: "no-store",
        });
        if (controller.signal.aborted || request.current !== version) return;
        setItems(result.items);
        setLoadFailed(false);
      } catch {
        if (!controller.signal.aborted && request.current === version) setLoadFailed(true);
      } finally {
        inFlight = false;
      }
    }
    void load();
    const interval = updating ? window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 4000) : undefined;
    const onFocus = () => { void load(); };
    window.addEventListener("focus", onFocus);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
    };
  }, [filesVersion, reload, updating]);

  const queue = items?.filter((item) => !isArchived(item)) ?? [];
  const rows = tab === "queue" ? queue : items?.filter(isArchived) ?? [];
  const selected = rows.find((item) => item.id === selectedId) ?? rows[0];
  const editing = selected && draft?.id === selected.id ? draft : undefined;
  const extension = selected ? suffixOf(selected.originalName) : "";
  const unchangedStem = selected && selected.name.endsWith(extension)
    ? selected.name.slice(0, selected.name.length - extension.length) : selected?.name;
  const canApprove = selected && !isPreparing(selected) && Boolean(editing ? editing.stem.trim() : selected.suggestedStem);

  function selectItem(id: string) {
    setSelectedId(id);
    setDraft(undefined);
    setMobileOpen(true);
    setShowPreview(true);
    requestAnimationFrame(() => detailHeading.current?.focus());
  }

  function changeTab(next: Tab) {
    setTab(next);
    setSelectedId(undefined);
    setDraft(undefined);
    setMobileOpen(false);
    setShowPreview(true);
  }

  function openHistoryItem(id: string) {
    setTab("history");
    selectItem(id);
  }

  async function decide(id: string, action: Action) {
    if (busy) return;
    const item = items?.find((candidate) => candidate.id === id);
    if (!item) return;
    const proposal = editing?.stem.trim() ?? item.suggestedStem ?? undefined;
    const filing = editing?.collection;
    setBusy(true);
    setNotice(undefined);
    ++request.current;
    try {
      const result = await apiFetch<Pick<Review, "name" | "hasUndo" | "revision" | "filings">>(`/api/upload-reviews/${id}/decision`, {
        method: "POST",
        body: JSON.stringify(action === "approve" ? {
          action,
          revision: editing?.revision ?? item.revision,
          ...(proposal !== unchangedStem && { stem: proposal }),
          ...(filing && filing !== "keep" && { collectionId: filing === "none" ? null : filing }),
        } : { action }),
      });
      const state = action === "approve" ? "approved" : action === "skip" ? "skipped" : "pending";
      ++request.current;
      setItems((current) => current?.map((entry) => entry.id === id
        ? { ...entry, ...result, state, updatedAt: new Date().toISOString() }
        : entry) ?? null);
      setDraft(undefined);
      if (action === "approve" || action === "undo") onReviewedFile(id, result.name, result.filings);
      if (action === "approve" || action === "skip") {
        const index = queue.findIndex((entry) => entry.id === id);
        const next = queue[index + 1] ?? (index > 0 ? queue[0] : undefined);
        if (next && next.id !== id) selectItem(next.id);
        else setMobileOpen(false);
      } else {
        setTab("queue");
        selectItem(id);
      }
      setNotice({
        text: action === "approve" ? "Upload approved." : action === "skip"
          ? "Moved to History." : action === "undo" ? "Changes undone." : "Returned to the review queue.",
        ...(action === "approve" && result.hasUndo && { undoId: id }),
      });
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (code === "review_changed" || code === "collection_unavailable") setDraft(undefined);
      setNotice({
        text: errors[code] ?? "The decision couldn’t be saved. Try again.",
        error: true,
        ...((code === "undo_stale" || code === "undo_collection_deleted") && { reviewId: id }),
      });
    } finally {
      setBusy(false);
      setReload((value) => value + 1);
    }
  }

  const folderGroups = [
    { options: [{ value: "keep", label: "Keep current filing" }, { value: "none", label: "Remove automatic filing" }] },
    ...(["manual", "auto"] as const).map((kind) => ({
      label: kind === "manual" ? "Your folders" : "Automatic collections",
      options: collections.filter((collection) => collection.kind === kind).map((collection) => ({
        value: collection.id, label: collection.name,
      })),
    })).filter((group) => group.options.length > 0),
  ];

  return (
    <section className="mx-auto max-w-[1440px] space-y-5 pb-10">
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-heading sm:text-4xl">Review uploads</h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-fg">Check suggested names and where Arkive filed your uploads.</p>
        </div>
        <nav aria-label="Upload review views" className="flex rounded-xl border border-line bg-card/60 p-1">
          {([["queue", "To review", Inbox], ["history", "History", History]] as const).map(([key, title, Icon]) => (
            <button key={key} type="button" aria-pressed={tab === key} disabled={busy} onClick={() => changeTab(key)}
              className={cn("flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted outline-none transition-colors hover:text-heading focus-visible:ring-2 focus-visible:ring-accent/60",
                tab === key && "bg-surface text-heading shadow-sm")}>
              <Icon size={15} aria-hidden="true" />
              {title}
              {key === "queue" && items && <span className="rounded-md bg-accent/10 px-1.5 text-xs tabular-nums text-accent">{queue.length}</span>}
            </button>
          ))}
        </nav>
      </header>

      {notice && (
        <div role={notice.error ? "alert" : "status"} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm text-heading">
          {!notice.error && <Check size={16} className="text-accent" aria-hidden="true" />}
          <span className="min-w-0 flex-1">{notice.text}</span>
          {notice.undoId && <button type="button" disabled={busy} className="font-medium text-accent underline-offset-4 hover:underline" onClick={() => void decide(notice.undoId!, "undo")}>Undo</button>}
          {notice.reviewId && <button type="button" className="font-medium text-accent underline-offset-4 hover:underline" onClick={() => openHistoryItem(notice.reviewId!)}>View in History</button>}
          <button type="button" aria-label="Dismiss notification" className="grid size-7 place-items-center rounded-md text-muted hover:bg-card hover:text-heading" onClick={() => setNotice(undefined)}><X size={15} /></button>
        </div>
      )}
      {loadFailed && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-card/50 p-4 text-sm text-heading">
          Couldn’t refresh uploads.
          <button type="button" className="font-medium text-accent underline-offset-4 hover:underline" onClick={() => setReload((value) => value + 1)}>Retry</button>
        </div>
      )}

      {items === null ? !loadFailed && <p role="status" className="p-8 text-center text-sm text-muted">Loading uploads…</p>
        : rows.length === 0 ? (
          <div className="grid min-h-64 justify-items-center gap-3 rounded-2xl border border-line bg-card/40 px-6 py-12 text-center [align-content:center]">
            {tab === "queue" ? <Inbox size={27} className="text-accent" /> : <History size={27} className="text-accent" />}
            <h2 className="font-heading text-xl font-medium text-heading">{tab === "queue" ? "You’re caught up" : "No reviewed uploads yet"}</h2>
            <p className="text-sm text-fg">{tab === "queue" ? "New PDFs, Word documents, and supported screenshots will appear here." : "Approvals and skipped suggestions will appear here."}</p>
            {tab === "queue" && <button type="button" className={cn(button, neutral, "mt-2")} onClick={openUpload}>Upload files</button>}
          </div>
        ) : (
          <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(14rem,0.7fr)_minmax(0,2fr)]">
            <section aria-label={tab === "queue" ? "Upload queue" : "Reviewed uploads"} className={cn("min-w-0 overflow-hidden rounded-2xl border border-line bg-card/45", mobileOpen && "hidden lg:block")}>
              <h2 className="border-b border-line px-4 py-3.5 text-sm font-medium text-heading">{tab === "queue" ? "Upload queue" : "Recent decisions"}</h2>
              <ul className="max-h-[70dvh] space-y-1 overflow-auto p-2">
                {rows.map((item) => {
                  const Icon = item.mime.startsWith("image/") ? Image : FileText;
                  return (
                    <li key={item.id}>
                      <button type="button" disabled={busy} aria-current={selected?.id === item.id ? "true" : undefined} onClick={() => selectItem(item.id)}
                        className={cn("flex w-full min-w-0 items-center gap-3 rounded-lg border border-transparent px-2.5 py-3 text-left outline-none transition-colors hover:bg-surface focus-visible:ring-2 focus-visible:ring-accent/60",
                          selected?.id === item.id && "lg:border-accent/25 lg:bg-accent/8")}>
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-bg text-accent"><Icon size={16} aria-hidden="true" /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-heading">{item.name}</span>
                          <span className="mt-1 block text-xs leading-snug text-muted">{labelFor(item)}</span>
                        </span>
                        <ChevronRight size={15} className="shrink-0 text-muted" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
            {selected && (
              <section aria-label="Upload details" className={cn("min-w-0 rounded-2xl border border-line bg-card/45", !mobileOpen && "hidden lg:block")}>
                <div className="border-b border-line px-4 py-4 sm:px-6">
                  <button type="button" onClick={() => { setMobileOpen(false); setDraft(undefined); }}
                    className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-accent lg:hidden">
                    <ArrowLeft size={15} aria-hidden="true" /> {tab === "queue" ? "Back to queue" : "Back to History"}
                  </button>
                  <h2 ref={detailHeading} tabIndex={-1} className="wrap-anywhere font-heading text-xl font-semibold text-heading outline-none">{selected.name}</h2>
                  <p className="mt-1 text-xs font-medium text-muted">{labelFor(selected)}</p>
                </div>
                <form onSubmit={(event) => { event.preventDefault(); if (canApprove) void decide(selected.id, "approve"); }}>
                  <div className="space-y-4 px-4 py-4 sm:px-6">
                    <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-3 text-sm">
                      <dt className="text-muted">Original</dt>
                      <dd className="wrap-anywhere text-heading">{selected.originalName}</dd>
                      <dt className="text-muted">{editing ? "Name" : "Suggested"}</dt>
                      <dd className="min-w-0">
                        {editing ? (
                          <div className="flex max-w-xl items-center rounded-lg border border-line bg-bg focus-within:border-accent/70">
                            <input aria-label="Filename without extension" autoFocus required value={editing.stem}
                              maxLength={Math.max(1, 512 - extension.length)} onChange={(event) => setDraft({ ...editing, stem: event.target.value })}
                              className="h-10 min-w-0 flex-1 rounded-lg bg-transparent px-2.5 text-heading outline-none" />
                            {extension && <span className="max-w-[25%] truncate border-l border-line px-2.5 font-mono text-xs text-muted">{extension}</span>}
                          </div>
                        ) : <span className={cn("wrap-anywhere", selected.suggestedStem ? "font-medium text-heading" : "text-muted")}>
                          {selected.suggestedStem ? selected.suggestedStem + extension : isPreparing(selected) ? "Checking the file’s text…" : "No name suggestion"}
                        </span>}
                      </dd>
                      <dt className="pt-0.5 text-muted">Filed in</dt>
                      <dd className="flex min-w-0 flex-wrap items-center gap-1.5">
                        {selected.filings.length ? selected.filings.map((filing) => (
                          <span key={filing.id} className="inline-flex min-w-0 items-center gap-1.5 rounded-md border border-line bg-surface px-2 py-0.5 text-xs text-heading">
                            <Folder size={13} className="shrink-0 text-accent" aria-hidden="true" /> <span className="wrap-anywhere">{filing.name}</span>
                          </span>
                        )) : <span className="text-muted">No collection yet</span>}
                      </dd>
                      {editing && <>
                        <dt className="pt-2 text-muted">Destination</dt>
                        <dd className="min-w-0">
                          <SearchFilterMenu label="Destination collection" icon={Folder} value={editing.collection} groups={folderGroups}
                            onChange={(collection) => setDraft({ ...editing, collection })} />
                          <p className="mt-2 text-xs leading-relaxed text-muted">A new destination replaces the automatic filing. Your other folder links stay in place.</p>
                        </dd>
                      </>}
                    </dl>
                    {selected.evidence && (
                      <blockquote className="flex gap-2.5 rounded-lg border border-line bg-bg/60 px-3 py-3">
                        <Quote size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                        <div><p className="text-xs font-medium text-muted">{selected.mime.startsWith("image/") ? "Text read from the screenshot" : "Excerpt from the file"}</p>
                          <p className="mt-1 wrap-anywhere text-sm leading-relaxed text-heading">{selected.evidence}</p></div>
                      </blockquote>
                    )}
                  </div>
                  <div className="border-t border-line">
                    <button type="button" aria-expanded={showPreview} onClick={() => setShowPreview((open) => !open)}
                      className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-heading hover:bg-surface sm:px-6">
                      File preview <ChevronRight size={16} className={cn("text-muted transition-transform", showPreview && "rotate-90")} aria-hidden="true" />
                    </button>
                    {showPreview && <div className="h-[min(47dvh,32rem)] min-h-56 overflow-auto border-t border-line bg-bg/80">
                      <ReviewPreview key={selected.id} id={selected.id} status={selected.status} />
                    </div>}
                  </div>
                  <div className="fixed inset-x-0 bottom-0 z-20 flex flex-wrap justify-end gap-2 border-t border-line bg-bg px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-lg sm:px-6 lg:static lg:rounded-b-2xl lg:bg-card/50 lg:shadow-none">
                    {tab === "queue" ? (
                      <>
                        {editing ? <button type="button" className={cn(button, neutral, "mr-auto")} disabled={busy} onClick={() => setDraft(undefined)}>Cancel</button>
                          : <button type="button" className={cn(button, "mr-auto text-fg hover:bg-card")} disabled={busy} onClick={() => void decide(selected.id, "skip")}>Skip</button>}
                        {!editing && <button type="button" className={cn(button, neutral)} disabled={busy || isPreparing(selected)}
                          onClick={() => setDraft({ id: selected.id, revision: selected.revision, stem: selected.suggestedStem ?? unchangedStem ?? "", collection: "keep" })}>
                          <Pencil size={14} aria-hidden="true" /> Edit
                        </button>}
                        <button type="submit" className={cn(button, primary)}
                          disabled={busy || !canApprove}>
                          <Check size={16} aria-hidden="true" /> Approve
                        </button>
                      </>
                    ) : selected.state === "skipped"
                      ? <button type="button" className={cn(button, neutral)} disabled={busy} onClick={() => void decide(selected.id, "reopen")}><RotateCcw size={15} aria-hidden="true" /> Review again</button>
                      : selected.hasUndo && <button type="button" className={cn(button, neutral)} disabled={busy} onClick={() => void decide(selected.id, "undo")}><RotateCcw size={15} aria-hidden="true" /> Undo</button>}
                  </div>
                </form>
              </section>
            )}
          </div>
        )}
    </section>
  );
}

function ReviewPreview({ id, status }: { id: string; status: BackendFile["status"] }) {
  const [result, setResult] = useState<{ file?: BackendFile; failed?: true }>({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    apiFetch<{ file: BackendFile }>(`/api/files/${id}`, {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]),
    }).then(({ file }) => setResult({ file })).catch(() => {
      if (!controller.signal.aborted) setResult({ failed: true });
    });
    return () => controller.abort();
  }, [id, status, attempt]);
  if (result.file) return <FilePreview file={result.file} />;
  if (result.failed) return <PreviewMessage message="Couldn’t load the file details." showDownload={false}
    onRetry={() => { setResult({}); setAttempt((value) => value + 1); }} />;
  return <PreviewLoading />;
}
