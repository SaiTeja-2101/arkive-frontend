import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import {
  formatBytes,
  guessCollection,
  kindForName,
  type FileItem,
} from "@/components/dashboard/data";

export const dynamic = "force-dynamic";

type BackendFile = {
  id: string;
  name: string;
  size: number;
  createdAt: string;
};

async function fetchInitialFiles(token: string): Promise<FileItem[]> {
  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
  try {
    const res = await fetch(`${apiBase}/api/files`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const body = (await res.json()) as { files: BackendFile[] };
    return body.files.map((f) => ({
      id: f.id,
      name: f.name,
      kind: kindForName(f.name),
      size: formatBytes(f.size),
      opened: "just now",
      collection: guessCollection(f.name),
    }));
  } catch {
    return [];
  }
}

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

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

  const initialFiles = session?.access_token
    ? await fetchInitialFiles(session.access_token)
    : [];

  return (
    <DashboardShell
      user={{ name: fullName, email, firstName }}
      initialFiles={initialFiles}
    />
  );
}
