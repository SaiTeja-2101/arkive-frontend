export const SEARCH_TYPES = {
  pdf: "PDF",
  document: "Document",
  spreadsheet: "Spreadsheet",
  presentation: "Presentation",
  image: "Image",
  audio: "Audio",
  video: "Video",
  other: "Other",
} as const;

export const SEARCH_PATH = "/dashboard/search";
export const SEARCH_QUERY_LIMIT = 256;
export const SEARCH_RESULT_LIMIT = 50;

export type SearchType = keyof typeof SEARCH_TYPES;
export type SearchFilters = { q: string; type?: SearchType; collection?: string };
export type BackendSearchResult = {
  id: string;
  name: string;
  mime: string;
  size: number;
  status: string;
  createdAt: string;
  rank: number;
  snippet: string;
  source: "fts" | "vector" | "hybrid";
};

export function parseSearchType(value: string | null): SearchType | undefined {
  if (value && Object.hasOwn(SEARCH_TYPES, value)) return value as SearchType;
}

export function parseSearchId(value: string | null): string | undefined {
  if (value && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
    return value.toLowerCase();
  }
}

export function searchParams({ q, type, collection }: SearchFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (type) params.set("type", type);
  if (collection) params.set("collection", collection);
  return params;
}

export function searchHref(filters: SearchFilters, preview?: string): string {
  const params = searchParams(filters);
  if (preview) params.set("preview", preview);
  const query = params.toString();
  return query ? SEARCH_PATH + "?" + query : SEARCH_PATH;
}
