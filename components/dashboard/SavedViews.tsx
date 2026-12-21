"use client";

import { Bookmark, BookmarkPlus, Pencil, Trash2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import { SEARCH_TYPES, UPLOAD_WINDOWS, hasSearch, type SearchFilters, type SearchType, type UploadWindow } from "@/lib/search";
import { cn } from "@/lib/utils";

type View = {
  id: string;
  name: string;
  q: string | null;
  type: SearchType | null;
  collection: string | null;
  collectionName: string | null;
  uploaded: UploadWindow | null;
};

type Panel =
  | { kind: "list" }
  | { kind: "create"; filters: SearchFilters; collectionName?: string }
  | { kind: "edit" | "delete"; view: View };

const API = "/api/saved-views";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const BUTTON = "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50";
const SECONDARY = cn(BUTTON, FOCUS, "border border-line-strong bg-surface text-heading enabled:hover:bg-card");
const PRIMARY = cn(BUTTON, FOCUS, "bg-accent text-accent-on enabled:hover:bg-accent-hover");

function fromView({ q, type, collection, uploaded }: View): SearchFilters {
  return { q: q ?? "", type: type ?? undefined, collection: collection ?? undefined, uploaded: uploaded ?? undefined };
}

function describe(filters: SearchFilters, collectionName?: string | null) {
  return [filters.type && SEARCH_TYPES[filters.type],
    filters.collection && (collectionName ?? "Collection unavailable"),
    filters.uploaded && UPLOAD_WINDOWS[filters.uploaded]].filter(Boolean).join(" · ");
}

const errorMessages: Record<string, string> = {
  view_name_taken: "You already have a view with that name.",
  collection_unavailable: "That collection is unavailable. Choose another collection or clear the filter.",
  not_found: "This view is no longer available. Reopen Saved views to refresh the list.",
};

export function SavedViews({ filters, canSave, collectionName, onOpen }: {
  filters: SearchFilters;
  canSave: boolean;
  collectionName?: string;
  onOpen: (filters: SearchFilters) => void;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const nameInput = useRef<HTMLInputElement>(null);
  const running = useRef(false);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [views, setViews] = useState<View[] | null>();
  const [attempt, setAttempt] = useState(0);
  const [name, setName] = useState("");
  const [useCurrent, setUseCurrent] = useState(false);
  const [removeCollection, setRemoveCollection] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mode = panel?.kind;

  useEffect(() => {
    if (mode !== "list") return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
    void apiFetch<{ views: View[] }>(API, { signal, cache: "no-store" })
      .then(({ views }) => { if (!controller.signal.aborted) setViews(views); })
      .catch(() => { if (!controller.signal.aborted) setViews(null); });
    return () => controller.abort();
  }, [mode, attempt]);

  useEffect(() => {
    if (mode) (nameInput.current ?? heading.current)?.focus();
  }, [mode]);

  function show(next: Panel) {
    setError("");
    setName(next.kind === "edit" ? next.view.name : "");
    setUseCurrent(false);
    setRemoveCollection(false);
    if (next.kind === "list") setViews(undefined);
    setPanel(next);
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }

  function close() {
    if (running.current) return;
    dialog.current?.close();
    setPanel(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (running.current || !panel || panel.kind === "list") return;
    const deleting = panel.kind === "delete";
    const creating = panel.kind === "create";
    const trimmed = name.trim();
    if (!deleting && !trimmed) {
      setError("Enter a name for the view.");
      return;
    }
    if (!creating && !deleting && useCurrent && !canSave) {
      setError("Run a search with an available collection to update this view.");
      return;
    }
    const nextFilters = creating ? panel.filters : deleting ? undefined : useCurrent ? filters
      : removeCollection ? { ...fromView(panel.view), collection: undefined } : undefined;
    if (nextFilters && !hasSearch(nextFilters)) {
      setError("Choose a query or another filter before removing this collection.");
      return;
    }
    running.current = true;
    setBusy(true);
    setError("");
    try {
      await apiFetch(creating ? API : API + "/" + encodeURIComponent(panel.view.id), {
        method: creating ? "POST" : deleting ? "DELETE" : "PATCH",
        body: deleting ? undefined : JSON.stringify({ name: trimmed, filters: nextFilters }),
        signal: AbortSignal.timeout(15_000),
      });
      show({ kind: "list" });
    } catch (cause) {
      setError(errorMessages[cause instanceof Error ? cause.message : ""] ?? "Couldn’t save your change. Try again.");
    } finally {
      running.current = false;
      setBusy(false);
    }
  }

  const editing = panel?.kind === "edit";
  const missing = editing && Boolean(panel.view.collection && !panel.view.collectionName);
  const shownFilters = panel?.kind === "create" ? panel.filters
    : editing ? (useCurrent ? filters : removeCollection ? { ...fromView(panel.view), collection: undefined } : fromView(panel.view))
    : undefined;
  const shownCollection = panel?.kind === "create" ? panel.collectionName
    : editing ? (useCurrent ? collectionName : panel.view.collectionName) : undefined;
  const title = mode === "create" ? "Save view" : mode === "edit" ? "Edit saved view"
    : mode === "delete" ? "Delete saved view" : "Saved views";

  return (
    <div className="ml-auto flex flex-wrap items-center gap-2">
      <button type="button" aria-haspopup="dialog" className={SECONDARY} onClick={() => show({ kind: "list" })}>
        <Bookmark size={15} aria-hidden="true" className="text-accent" /> Saved views
      </button>
      <button type="button" aria-haspopup="dialog" disabled={!canSave} className={SECONDARY}
        onClick={() => show({ kind: "create", filters, collectionName })}>
        <BookmarkPlus size={15} aria-hidden="true" className="text-accent" /> Save view
      </button>

      <dialog ref={dialog} aria-labelledby={titleId}
        className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85dvh] w-full max-w-none overflow-hidden rounded-t-2xl border border-line-strong bg-surface text-heading shadow-2xl backdrop:bg-bg/70 sm:inset-0 sm:m-auto sm:max-w-[32rem] sm:rounded-2xl"
        onCancel={(event) => { event.preventDefault(); close(); }}
        onClose={() => { if (!dialog.current?.open) setPanel(null); }}
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
      >
        <div className="flex max-h-[85dvh] min-h-0 flex-col pb-[env(safe-area-inset-bottom)]">
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-3">
            <h2 ref={heading} tabIndex={-1} id={titleId} className="flex items-center gap-2.5 font-heading text-base font-semibold outline-none">
              <Bookmark size={17} aria-hidden="true" className="text-accent" /> {title}
            </h2>
            <button type="button" aria-label="Close saved views" disabled={busy} onClick={close}
              className={cn("grid size-10 place-items-center rounded-lg text-muted hover:bg-card hover:text-heading disabled:opacity-50", FOCUS)}>
              <X size={18} aria-hidden="true" />
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
            {mode === "list" && (
              views === undefined ? <p role="status" className="py-4 text-sm text-fg">Loading saved views…</p>
                : views === null ? (
                  <div className="space-y-3 py-3">
                    <p role="alert" className="text-sm text-fg">Couldn’t load saved views.</p>
                    <button type="button" className={SECONDARY} onClick={() => {
                      setViews(undefined);
                      setAttempt((value) => value + 1);
                    }}>Try again</button>
                  </div>
                ) : views.length === 0 ? (
                  <p className="py-4 text-sm leading-6 text-fg">Save a search to open it here.</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {views.map((view) => {
                      const unavailable = Boolean(view.collection && !view.collectionName);
                      return (
                        <li key={view.id} className="flex min-w-0 items-center gap-1.5 py-1.5">
                          <button type="button" disabled={unavailable} aria-label={"Open " + view.name}
                            className={cn("min-w-0 flex-1 rounded-lg px-2.5 py-2 text-left enabled:hover:bg-card disabled:cursor-not-allowed", FOCUS)}
                            onClick={() => { close(); onOpen(fromView(view)); }}>
                            <span className="block truncate text-sm font-semibold text-heading">{view.name}</span>
                            <span className="block truncate text-xs leading-5 text-fg">{view.q}</span>
                            <span className="block break-words text-xs text-muted">{describe(fromView(view), view.collectionName)}</span>
                          </button>
                          <button type="button" aria-label={"Edit " + view.name} title="Edit view"
                            className={cn("grid size-10 shrink-0 place-items-center rounded-lg text-fg hover:bg-card hover:text-heading", FOCUS)}
                            onClick={() => show({ kind: "edit", view })}><Pencil size={15} aria-hidden="true" /></button>
                          <button type="button" aria-label={"Delete " + view.name} title="Delete view"
                            className={cn("grid size-10 shrink-0 place-items-center rounded-lg text-muted hover:bg-card hover:text-heading", FOCUS)}
                            onClick={() => show({ kind: "delete", view })}><Trash2 size={15} aria-hidden="true" /></button>
                        </li>
                      );
                    })}
                  </ul>
                )
            )}

            {panel && panel.kind !== "list" && (
              <form className="space-y-4" onSubmit={submit}>
                {panel.kind === "delete" ? (
                  <p className="break-words text-sm leading-6 text-fg">Delete <strong className="text-heading">{panel.view.name}</strong> from Saved views?</p>
                ) : (
                  <>
                    <label className="block text-sm font-medium text-heading">
                      View name
                      <input ref={nameInput} name="name" type="text" required maxLength={60} value={name}
                        onChange={(event) => setName(event.target.value)} disabled={busy}
                        className={cn("mt-2 block h-10 w-full rounded-lg border border-line-strong bg-bg px-3 text-sm text-heading", FOCUS)}
                        placeholder="Workshop screenshots" />
                    </label>
                    {editing && canSave && (
                      <label className="flex items-center gap-2.5 text-sm text-fg">
                        <input type="checkbox" checked={useCurrent} disabled={busy}
                          onChange={(event) => setUseCurrent(event.target.checked)} className="size-4 accent-[var(--accent)]" />
                        Update using the current search filters
                      </label>
                    )}
                    {missing && !useCurrent && (
                      <label className="flex items-center gap-2.5 text-sm text-fg">
                        <input type="checkbox" checked={removeCollection} disabled={busy}
                          onChange={(event) => setRemoveCollection(event.target.checked)} className="size-4 accent-[var(--accent)]" />
                        Remove unavailable collection
                      </label>
                    )}
                    {shownFilters && (
                      <div className="rounded-lg border border-line bg-bg/60 px-3 py-2.5">
                        <p className="break-words text-sm font-medium text-heading">{shownFilters.q}</p>
                        <p className="mt-1 break-words text-xs text-muted">{describe(shownFilters, shownCollection)}</p>
                      </div>
                    )}
                  </>
                )}
                {error && <p role="alert" className="text-sm text-fg">{error}</p>}
                <div className="flex flex-wrap justify-end gap-2">
                  <button type="button" disabled={busy} className={SECONDARY}
                    onClick={() => panel.kind === "create" ? close() : show({ kind: "list" })}>Cancel</button>
                  <button type="submit" disabled={busy} className={PRIMARY}>
                    {busy ? (panel.kind === "delete" ? "Deleting…" : "Saving…")
                      : panel.kind === "delete" ? "Delete view" : panel.kind === "create" ? "Save view" : "Save changes"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </dialog>
    </div>
  );
}
