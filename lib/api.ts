"use client";

import { createClient } from "./supabase/client";

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export type BackendCollection = {
  id: string;
  name: string;
  slug: string;
  kind: "auto" | "manual";
};

export type BackendFile = {
  id: string;
  userId: string;
  name: string;
  mime: string;
  size: number;
  sha256: string;
  storagePath: string;
  extractedText: string | null;
  status: "uploaded" | "extracting" | "ready" | "failed";
  searchIndex?: "filename" | "keyword" | "semantic";
  imageTextStatus?: "ready" | "empty" | "unsupported" | "unavailable" | null;
  createdAt: string;
  deletedAt: string | null;
  lastOpenedAt?: string | null;
  /** Short-lived signed URL for an image thumbnail (image mimes only). */
  thumbUrl?: string | null;
  collections?: BackendCollection[];
};

export type BackendCollectionSummary = BackendCollection & {
  createdAt: string;
  fileCount: number;
  /** Number of direct subfolders (manual children). */
  subfolderCount?: number;
  lastGrowAt: string | null;
  /** Parent folder id (null = top-level). Only manual collections nest. */
  parentId?: string | null;
};

/** A subfolder inside a collection (manual collections only). */
export type BackendFolder = {
  id: string;
  name: string;
  slug: string;
  kind: "auto" | "manual";
  parentId: string | null;
  createdAt: string;
  /** Combined count of subfolders + files inside this folder. */
  itemCount: number;
};

/** One hop in a folder's ancestor chain (root → current). */
export type BreadcrumbEntry = { id: string; name: string };

/* -------------------------------------------------------------------------- */
/* Phase 7 — smart suggestions                                                */
/* -------------------------------------------------------------------------- */

export type HydratedFile = {
  id: string;
  name: string;
  size: number;
  mime: string;
  createdAt: string;
  preview: string;
  collection: { name: string; slug: string } | null;
};

export type DuplicateSuggestionPayload = {
  fileA: HydratedFile | null;
  fileB: HydratedFile | null;
  similarity: number;
};

export type StaleSuggestionPayload = {
  files: HydratedFile[];
  olderThanDays: number;
};

export type BackendSuggestion =
  | {
      id: string;
      kind: "duplicate";
      status: "active";
      createdAt: string;
      payload: DuplicateSuggestionPayload;
    }
  | {
      id: string;
      kind: "stale";
      status: "active";
      createdAt: string;
      payload: StaleSuggestionPayload;
    };

/**
 * Fetch a short-lived signed URL for a file. Pass `download=true` to get a URL
 * whose Content-Disposition forces a download (with the original filename);
 * otherwise the URL renders inline (used for pdf/image/audio/video previews).
 */
export async function getFileDownloadUrl(
  id: string,
  download = false,
  signal?: AbortSignal,
): Promise<string> {
  const body = await apiFetch<{ url: string }>(
    `/api/files/${id}/download-url${download ? "?download=1" : ""}`,
    { signal },
  );
  return body.url;
}

/** Trigger a browser download of a file via a fresh signed (attachment) URL. */
export async function downloadFile(id: string): Promise<void> {
  const url = await getFileDownloadUrl(id, true);
  const a = document.createElement("a");
  a.href = url;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Soft-delete a file (moves it to Trash). */
export async function deleteFile(id: string): Promise<void> {
  await apiFetch(`/api/files/${id}`, { method: "DELETE" });
}

/** Rename a file's display name. Returns the updated { id, name }. */
export async function renameFile(
  id: string,
  name: string,
): Promise<{ id: string; name: string }> {
  const body = await apiFetch<{ file: { id: string; name: string } }>(
    `/api/files/${id}`,
    { method: "PATCH", body: JSON.stringify({ name }) },
  );
  return body.file;
}

/** Permanently delete the account and all its data (irreversible). */
export async function deleteAccount(): Promise<void> {
  await apiFetch(`/api/me`, { method: "DELETE" });
}

/* -------------------------------------------------------------------------- */
/* Phase 9 — file listing variants, recents, trash                            */
/* -------------------------------------------------------------------------- */

/**
 * List files. `sort: "recent"` orders by last-opened; `deleted: true` is Trash;
 * `shared: true` returns only files with an active share link.
 */
export async function listFiles(
  params: { sort?: "recent"; deleted?: boolean; shared?: boolean } = {},
): Promise<BackendFile[]> {
  const qs = new URLSearchParams();
  if (params.sort) qs.set("sort", params.sort);
  if (params.deleted) qs.set("deleted", "true");
  if (params.shared) qs.set("shared", "true");
  const suffix = qs.toString() ? `?${qs.toString()}` : "";
  const body = await apiFetch<{ files: BackendFile[] }>(`/api/files${suffix}`);
  return body.files ?? [];
}

/** Mark a file opened (bumps it to the top of Recent). Fire-and-forget. */
export async function markFileOpened(id: string): Promise<void> {
  await apiFetch(`/api/files/${id}/open`, { method: "POST" });
}

/** Restore a soft-deleted file from Trash. Throws "duplicate_exists" on 409. */
export async function restoreFile(id: string): Promise<void> {
  await apiFetch(`/api/files/${id}/restore`, { method: "PATCH" });
}

/** Permanently delete a file (removes the blob + row). */
export async function purgeFile(id: string): Promise<void> {
  await apiFetch(`/api/files/${id}/purge`, { method: "DELETE" });
}

/* -------------------------------------------------------------------------- */
/* Phase 9 — collections CRUD + membership + storage usage                    */
/* -------------------------------------------------------------------------- */

export type CollectionDetail = BackendCollection & {
  createdAt: string;
  parentId: string | null;
};

export async function getCollectionFiles(id: string): Promise<{
  collection: CollectionDetail;
  folders: BackendFolder[];
  breadcrumb: BreadcrumbEntry[];
  files: BackendFile[];
}> {
  return apiFetch(`/api/collections/${id}/files`);
}

export async function createCollection(
  name: string,
  parentId?: string,
): Promise<BackendCollectionSummary> {
  const body = await apiFetch<{ collection: BackendCollectionSummary }>(
    `/api/collections`,
    {
      method: "POST",
      body: JSON.stringify(parentId ? { name, parentId } : { name }),
    },
  );
  return body.collection;
}

export async function renameCollection(id: string, name: string): Promise<void> {
  await apiFetch(`/api/collections/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });
}

export async function deleteCollection(id: string): Promise<void> {
  await apiFetch(`/api/collections/${id}`, { method: "DELETE" });
}

export async function addFileToCollection(
  collectionId: string,
  fileId: string,
): Promise<void> {
  await apiFetch(`/api/collections/${collectionId}/files`, {
    method: "POST",
    body: JSON.stringify({ fileId }),
  });
}

export async function removeFileFromCollection(
  collectionId: string,
  fileId: string,
): Promise<void> {
  await apiFetch(`/api/collections/${collectionId}/files/${fileId}`, {
    method: "DELETE",
  });
}

export type StorageUsage = {
  usedBytes: number;
  quotaBytes: number;
  fileCount: number;
  byKind: { kind: string; bytes: number; count: number }[];
};

export async function getStorage(): Promise<StorageUsage> {
  return apiFetch<StorageUsage>(`/api/storage`);
}

/* -------------------------------------------------------------------------- */
/* Phase 10 — public share links                                              */
/* -------------------------------------------------------------------------- */

export type ShareLink = {
  id: string;
  token: string;
  url: string;
  createdAt: string;
  expiresAt: string | null;
};

export type PublicShare = {
  file: {
    id: string;
    name: string;
    mime: string;
    size: number;
    createdAt: string;
    extractedText: string | null;
  };
  url: string;
  expiresIn: number;
};

export async function createShareLink(fileId: string): Promise<ShareLink> {
  const body = await apiFetch<{ share: ShareLink }>(
    `/api/files/${fileId}/share`,
    { method: "POST" },
  );
  return body.share;
}

export async function listShareLinks(fileId: string): Promise<ShareLink[]> {
  const body = await apiFetch<{ shares: ShareLink[] }>(
    `/api/files/${fileId}/shares`,
  );
  return body.shares ?? [];
}

export async function revokeShareLink(id: string): Promise<void> {
  await apiFetch(`/api/shares/${id}`, { method: "DELETE" });
}

/**
 * Resolve a public share token. Unauthenticated — hits the public endpoint
 * directly with no Authorization header. Throws "not_found" for dead links.
 */
export async function getPublicShare(token: string, signal?: AbortSignal): Promise<PublicShare> {
  const res = await fetch(`${API_BASE}/api/share/${encodeURIComponent(token)}`, {
    cache: "no-store",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (!res.ok) {
    throw new Error(res.status === 404 ? "not_found" : `HTTP ${res.status}`);
  }
  const share = await res.json() as PublicShare;
  const protocol = new URL(share.url).protocol;
  if (protocol !== "https:" && protocol !== "http:") throw new Error("Invalid share URL");
  return share;
}

export async function getAccessToken(): Promise<string | null> {
  const supabase = createClient();
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = await getAccessToken();
  const headers = new Headers(init.headers);
  if (!headers.has("Content-Type") && init.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, { ...init, headers });
  const text = await res.text();
  const body = text ? JSON.parse(text) : null;

  if (!res.ok) {
    const message =
      (body && typeof body === "object" && "error" in body
        ? String((body as { error: unknown }).error)
        : null) ?? `HTTP ${res.status}`;
    throw new Error(message);
  }
  return body as T;
}
