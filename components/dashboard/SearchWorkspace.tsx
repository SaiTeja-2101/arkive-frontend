"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, CalendarDays, File, FileSearch, FileText, Folder, Image, Music2, Search, Table2, Video, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { getPreviewKind } from "@/lib/preview-formats";
import { SEARCH_QUERY_LIMIT, SEARCH_RESULT_LIMIT, SEARCH_TYPES, UPLOAD_WINDOWS, hasSearch, parseSearchId, parseSearchType, parseUploadWindow, searchHref, searchParams, type BackendSearchResult, type SearchFilters } from "@/lib/search";
import { cn } from "@/lib/utils";
import { formatBytes } from "./data";
import { useDashboard } from "./DashboardChrome";
import { SearchExcerpt } from "./SearchExcerpt";
import { SearchFilterMenu } from "./SearchFilterMenu";
import { SearchPreview } from "./SearchPreview";
import { SavedViews } from "./SavedViews";

type SearchResponse = {
  key: string;
  attempt: number;
  results: BackendSearchResult[] | null;
};

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const PREVIEW_HISTORY_KEY = "arkiveSearchBeforePreview";

function fileRowId(id: string) {
  return "search-result-" + id;
}

export function SearchWorkspace() {
  const params = useSearchParams();
  const { collections, recordOpenedFile, refetchCollections, filesVersion } = useDashboard();
  const filters: SearchFilters = {
    q: (params.get("q") ?? "").trim().slice(0, SEARCH_QUERY_LIMIT),
    type: parseSearchType(params.get("type")),
    collection: parseSearchId(params.get("collection")),
    uploaded: parseUploadWindow(params.get("uploaded")),
  };
  const previewId = parseSearchId(params.get("preview"));
  const baseHref = searchHref(filters);
  const requestKey = searchParams(filters).toString();
  const [response, setResponse] = useState<SearchResponse | null>(null);
  const [attempt, setAttempt] = useState(0);
  const previousPreview = useRef<string | undefined>(undefined);
  const inputRef = useRef<HTMLInputElement>(null);
  const closingPreview = useRef(false);
  const q = filters.q;
  const searching = hasSearch(filters);
  const dateFilter = filters.uploaded;

  useEffect(() => {
    void refetchCollections();
  }, [refetchCollections]);

  // The request identifies the results alone. Switching or closing a preview
  // keeps this key and the scroll container intact.
  useEffect(() => {
    if (!searching) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
    const query = new URLSearchParams(requestKey);
    query.set("limit", String(SEARCH_RESULT_LIMIT));
    if (dateFilter) query.set("tz", Intl.DateTimeFormat().resolvedOptions().timeZone);
    const path = "/api/search?" + query.toString();
    void apiFetch<{ results: BackendSearchResult[] }>(path, { signal, cache: "no-store" }).then(({ results }) => {
      if (!signal.aborted) setResponse({ key: requestKey, attempt, results });
    }).catch(() => {
      if (!controller.signal.aborted) setResponse({ key: requestKey, attempt, results: null });
    });
    return () => controller.abort();
  }, [searching, dateFilter, requestKey, attempt, filesVersion]);

  useEffect(() => {
    const lastFile = previousPreview.current;
    previousPreview.current = previewId;
    closingPreview.current = false;
    if (!lastFile || previewId) return;
    const target = document.getElementById(fileRowId(lastFile)) ?? inputRef.current;
    target?.focus({ preventScroll: true });
  }, [previewId]);

  function applyFilters(next: SearchFilters) {
    const href = searchHref(next);
    if (href === baseHref) return;
    if (previewId) {
      previousPreview.current = undefined;
      window.history.replaceState(null, "", href);
    } else {
      window.history.pushState(null, "", href);
    }
  }

  function openPreview(id: string) {
    if (previewId === id) {
      document.getElementById("search-preview-close")?.focus({ preventScroll: true });
      return;
    }
    const href = searchHref(filters, id);
    if (previewId) {
      const marker = window.history.state?.[PREVIEW_HISTORY_KEY];
      window.history.replaceState(marker === baseHref ? { [PREVIEW_HISTORY_KEY]: marker } : null, "", href);
    } else {
      window.history.pushState({ [PREVIEW_HISTORY_KEY]: baseHref }, "", href);
    }
  }

  function closePreview() {
    if (closingPreview.current) return;
    if (window.history.state?.[PREVIEW_HISTORY_KEY] === baseHref) {
      closingPreview.current = true;
      window.history.back();
    } else {
      window.history.replaceState(null, "", baseHref);
    }
  }

  const collectionOptions = useMemo(() => {
    const byId = new Map(collections.map((collection) => [collection.id, collection]));
    return collections.map((collection) => {
      const parts = [collection.name];
      const seen = new Set([collection.id]);
      let parentId = collection.parentId;
      while (parentId && !seen.has(parentId)) {
        seen.add(parentId);
        const parent = byId.get(parentId);
        if (!parent) break;
        parts.unshift(parent.name);
        parentId = parent.parentId;
      }
      return { id: collection.id, name: parts.join(" / "), kind: collection.kind, count: collection.fileCount };
    }).sort((a, b) => a.name.localeCompare(b.name));
  }, [collections]);

  const current = searching && response?.key === requestKey && response.attempt === attempt ? response : null;
  const results = current?.results ?? [];
  const selectedFile = results.find((row) => row.id === previewId);
  const missingCollection = filters.collection && !collectionOptions.some((item) => item.id === filters.collection);
  const loading = searching && !current;
  const failed = current?.results === null;
  const filterCount = [filters.type, filters.collection, dateFilter].filter(Boolean).length;

  return (
    <section aria-labelledby="search-title">
      <div className="mb-5 flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-accent-border bg-accent-subtle text-accent">
          <Search size={19} aria-hidden="true" />
        </span>
        <h1 id="search-title" className="font-heading text-[28px] font-semibold tracking-[-0.04em] text-heading sm:text-[32px]">Search files</h1>
      </div>

      <form role="search" className="flex max-w-4xl items-center gap-2 rounded-xl border border-line-strong bg-surface px-2 py-2 shadow-sm focus-within:border-accent sm:gap-3 sm:pl-4"
        onSubmit={(event) => {
          event.preventDefault();
          const q = String(new FormData(event.currentTarget).get("q") ?? "").trim();
          applyFilters({ ...filters, q });
        }}
      >
        <Search size={18} className="ml-1 hidden shrink-0 text-fg/65 sm:block" aria-hidden="true" />
        <input
          key={q}
          ref={inputRef}
          type="search"
          name="q"
          aria-label="Search files and contents"
          defaultValue={q}
          placeholder="Search files and contents"
          maxLength={SEARCH_QUERY_LIMIT}
          className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-base text-heading outline-none placeholder:text-fg/65 sm:px-0"
        />
        <button type="submit" className={cn("min-h-10 shrink-0 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-on hover:bg-accent-hover", FOCUS)}>
          Search
        </button>
      </form>

      <div role="group" aria-label="Search filters" className="mb-5 mt-3 flex flex-wrap items-center gap-2.5">
        <SearchFilterMenu label="File type" icon={File} value={filters.type ?? ""}
          groups={[
            { options: [{ value: "", label: "All file types" }] },
            { label: "File types", options: Object.entries(SEARCH_TYPES).map(([value, label]) => ({ value, label })) },
          ]}
          onChange={(value) => applyFilters({ ...filters, type: parseSearchType(value) })}
        />
        <SearchFilterMenu label="Collection" icon={Folder} value={filters.collection ?? ""}
          groups={[
            { options: [{ value: "", label: "All collections" }, ...(missingCollection ? [{ value: filters.collection!, label: "Unavailable collection" }] : [])] },
            ...(["manual", "auto"] as const).map((kind) => ({
              label: kind === "manual" ? "Manual collections" : "Automatic collections",
              options: collectionOptions.filter((collection) => collection.kind === kind)
                .map((collection) => ({ value: collection.id, label: collection.name, count: collection.count })),
            })),
          ]}
          onChange={(value) => applyFilters({ ...filters, collection: parseSearchId(value) })}
        />
        <SearchFilterMenu label="Uploaded date" icon={CalendarDays} value={dateFilter ?? ""}
          groups={[{ options: [{ value: "", label: "Any time" },
            ...Object.entries(UPLOAD_WINDOWS).map(([value, label]) => ({ value, label }))] }]}
          onChange={(value) => applyFilters({ ...filters, uploaded: parseUploadWindow(value) })}
        />
        {filterCount > 0 && (
          <button type="button" onClick={() => applyFilters({ q })} className={cn("inline-flex h-10 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-fg hover:text-heading", FOCUS)}>
            <X size={14} aria-hidden="true" /> Clear filters
          </button>
        )}
        <SavedViews
          filters={filters}
          canSave={searching && !missingCollection}
          collectionName={collectionOptions.find(({ id }) => id === filters.collection)?.name}
          onOpen={(saved) => {
            if (searchHref(saved) !== baseHref) applyFilters(saved);
            else if (previewId) closePreview();
            else setAttempt((value) => value + 1);
          }}
        />
      </div>

      <div className={cn(
        "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-4",
        previewId && "lg:grid-cols-[minmax(14rem,0.7fr)_minmax(0,1.65fr)]",
      )}>
        <section aria-labelledby="search-results-title" className="min-w-0 overflow-hidden rounded-xl border border-line-strong bg-surface shadow-sm">
          <header className="flex h-12 items-center justify-between gap-2 border-b border-line bg-card/45 px-3.5 sm:px-4">
            <h2 id="search-results-title" className="shrink-0 text-sm font-semibold text-heading">Results</h2>
            <span aria-live="polite" className="min-w-0 truncate text-xs font-medium tabular-nums text-fg/75">
              {loading ? "Searching…" : current && !failed && (
                results.length === SEARCH_RESULT_LIMIT ? "50 results shown" :
                  results.length + (q ? results.length === 1 ? " match" : " matches" : results.length === 1 ? " file" : " files")
              )}
            </span>
          </header>
          <div key={requestKey} data-search-results-scroll aria-busy={loading} className="h-[max(21rem,calc(100dvh-22rem))] overflow-y-auto overscroll-contain">
            {loading ? (
              <div aria-hidden="true" className="divide-y divide-line">
                {[0, 1, 2, 3].map((row) => (
                  <div key={row} className="flex h-[84px] items-center gap-3 px-4 motion-safe:animate-pulse">
                    <span className="size-9 shrink-0 rounded-lg bg-card" />
                    <div className="grid flex-1 gap-2">
                      <span className="h-2.5 w-2/5 rounded-full bg-card" />
                      <span className="h-2 w-3/4 rounded-full bg-card" />
                    </div>
                  </div>
                ))}
              </div>
            ) : failed ? (
              <SearchMessage title="Search couldn’t load" description="Check your connection and try again.">
                <button type="button" className={cn("rounded-lg border border-line-strong bg-surface px-3 py-2 text-sm font-medium text-heading hover:bg-card", FOCUS)}
                  onClick={() => setAttempt((value) => value + 1)}>Retry search</button>
              </SearchMessage>
            ) : !searching ? (
              <SearchMessage title="Find a file" description="Enter a search or choose a filter to browse your files." />
            ) : results.length === 0 ? (
              <SearchMessage title={q ? "No matches" : "No files in this view"} description={filterCount ? "Try a different search or clear a filter." : "Try a shorter phrase or a different keyword."} />
            ) : (
              <ul className="divide-y divide-line">
                {results.map((file) => (
                  <li key={file.id}>
                    <SearchRow file={file} selected={previewId === file.id} onOpen={() => openPreview(file.id)} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {previewId && <SearchPreview key={previewId} fileId={previewId} name={selectedFile?.name} onClose={closePreview} onOpened={recordOpenedFile} />}
      </div>
    </section>
  );
}

function SearchMessage({ title, description, children }: { title: string; description: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto grid h-full max-w-xs content-center justify-items-center gap-2 px-5 text-center">
      <FileSearch size={23} className="mb-2 text-accent" aria-hidden="true" />
      <h3 className="font-heading text-base font-semibold text-heading">{title}</h3>
      <p className="text-sm leading-relaxed text-fg/80">{description}</p>
      {children}
    </div>
  );
}

function SearchRow({ file, selected, onOpen }: { file: BackendSearchResult; selected: boolean; onOpen: () => void }) {
  const kind = getPreviewKind({ ...file, extractedText: null });
  const Icon = kind === "sheet" ? Table2 : kind === "image" ? Image : kind === "audio" ? Music2 : kind === "video" ? Video : FileText;
  const extension = /\.([a-z\d]{1,8})$/i.exec(file.name)?.[1].toUpperCase();
  return (
    <button id={fileRowId(file.id)} type="button" aria-label={"Preview " + file.name} aria-current={selected || undefined} onClick={onOpen}
      className={cn("group flex h-[84px] w-full min-w-0 items-center gap-3 border-l-2 border-transparent px-3.5 text-left transition-colors hover:bg-card/65 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-4",
        selected && "border-l-accent bg-accent-subtle hover:bg-accent-subtle")}>
      <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-line bg-card/65 text-accent">
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-heading" title={file.name}>{file.name}</span>
        {file.snippet && (
          <span className="mt-0.5 block max-w-[65ch] truncate text-xs leading-5 text-fg/85">
            <SearchExcerpt snippet={file.snippet} />
          </span>
        )}
        <span className="block truncate font-mono text-[11px] leading-4 text-fg/70">{extension ?? "File"} · {formatBytes(file.size)}</span>
      </span>
      <ArrowUpRight size={16} className="shrink-0 text-fg/65 transition-colors group-hover:text-accent" aria-hidden="true" />
    </button>
  );
}
