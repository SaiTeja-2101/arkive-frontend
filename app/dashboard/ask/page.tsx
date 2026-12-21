import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { serverApiFetch } from "@/lib/server-api";
import { EmptyAsk } from "@/components/dashboard/EmptyAsk";
import type { BackendFile } from "@/lib/api";
import { buildPromptSuggestions } from "@/lib/prompt-suggestions";

export const dynamic = "force-dynamic";

type ChatListBody = {
  chats: Array<{
    id: string;
    title: string;
    lastMessageAt: string;
  }>;
};

type FilesBody = { files: BackendFile[] };

export default async function AskIndexPage() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  let suggestions: ReturnType<typeof buildPromptSuggestions> | undefined;

  if (session?.access_token) {
    // NOTE: redirect() works by throwing NEXT_REDIRECT, so it MUST live outside
    // the try/catch below — a local catch would swallow it and the redirect
    // would silently never happen. Capture the id inside the try, redirect after.
    let firstChatId: string | null = null;
    try {
      const body = await serverApiFetch<ChatListBody>(
        "/api/chats",
        session.access_token,
      );
      firstChatId = body.chats?.[0]?.id ?? null;
    } catch {
      // fall through to empty state
    }

    if (firstChatId) redirect(`/dashboard/ask/${firstChatId}`);

    try {
      const filesBody = await serverApiFetch<FilesBody>(
        "/api/files",
        session.access_token,
      );
      suggestions = buildPromptSuggestions(filesBody.files ?? []);
    } catch {
      // Atlas can still accept a question without suggestions.
    }
  }

  return <EmptyAsk suggestions={suggestions} />;
}
