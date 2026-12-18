import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DashboardChrome } from "@/components/dashboard/DashboardChrome";
import { backendToFileItem, type FileItem } from "@/components/dashboard/data";
import type {
  BackendCollectionSummary,
  BackendFile,
  BackendSuggestion,
} from "@/lib/api";

export const dynamic = "force-dynamic";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

async function fetchJson<T>(path: string, token: string, fallback: T): Promise<T> {
  try {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/");

  const {
    data: { session },
  } = await supabase.auth.getSession();

  const fullName =
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined) ??
    user.email ??
    "there";
  const firstName = fullName.split(/\s+/)[0] ?? fullName;
  const email = user.email ?? "";
  const avatarUrl =
    (user.user_metadata?.avatar_url as string | undefined) ??
    (user.user_metadata?.picture as string | undefined) ??
    null;

  const token = session?.access_token ?? "";
  const [filesBody, collectionsBody, suggestionsBody] = token
    ? await Promise.all([
        fetchJson<{ files: BackendFile[] }>("/api/files", token, { files: [] }),
        fetchJson<{ collections: BackendCollectionSummary[] }>(
          "/api/collections",
          token,
          { collections: [] },
        ),
        fetchJson<{ suggestions: BackendSuggestion[] }>(
          "/api/suggestions",
          token,
          { suggestions: [] },
        ),
      ])
    : [
        { files: [] as BackendFile[] },
        { collections: [] as BackendCollectionSummary[] },
        { suggestions: [] as BackendSuggestion[] },
      ];

  const initialFiles: FileItem[] = (filesBody.files ?? [])
    .filter((file) => file.status !== "uploaded" && file.status !== "extracting")
    .map(backendToFileItem);

  return (
    <DashboardChrome
      key={user.id}
      userId={user.id}
      user={{ name: fullName, email, firstName, avatarUrl }}
      initialFiles={initialFiles}
      initialCollections={collectionsBody.collections ?? []}
      initialSuggestions={suggestionsBody.suggestions ?? []}
    >
      {children}
    </DashboardChrome>
  );
}
