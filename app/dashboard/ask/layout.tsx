import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { serverApiFetch } from "@/lib/server-api";
import { AskShell, type ChatSummary } from "@/components/dashboard/AskShell";
import type { BackendCollectionSummary, StorageUsage } from "@/lib/api";

export const dynamic = "force-dynamic";

export default async function AskLayout({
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
  const email = user.email ?? "";

  let initialChats: ChatSummary[] = [];
  let initialCollections: BackendCollectionSummary[] = [];
  let storage: StorageUsage | undefined;
  if (session?.access_token) {
    const [chatsResult, collectionsResult, storageResult] = await Promise.allSettled([
      serverApiFetch<{ chats: ChatSummary[] }>(
        "/api/chats",
        session.access_token,
      ),
      serverApiFetch<{ collections: BackendCollectionSummary[] }>(
        "/api/collections",
        session.access_token,
      ),
      serverApiFetch<StorageUsage>("/api/storage", session.access_token),
    ]);
    if (storageResult.status === "fulfilled") storage = storageResult.value;
    if (chatsResult.status === "fulfilled") {
      initialChats = chatsResult.value.chats ?? [];
    }
    if (collectionsResult.status === "fulfilled") {
      initialCollections = collectionsResult.value.collections ?? [];
    }
  }

  return (
    <AskShell
      user={{ name: fullName, email }}
      storage={storage}
      initialChats={initialChats}
      initialCollections={initialCollections}
    >
      {children}
    </AskShell>
  );
}
