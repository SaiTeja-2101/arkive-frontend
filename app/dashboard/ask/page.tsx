import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { serverApiFetch } from "@/lib/server-api";
import { EmptyAsk } from "@/components/dashboard/EmptyAsk";
import { buildPromptSuggestions } from "@/lib/prompt-suggestions";

export const dynamic = "force-dynamic";

type ChatListBody = {
  chats: Array<{
    id: string;
    title: string;
    lastMessageAt: string;
  }>;
};

type FilesBody = {
  files: Array<{
    id: string;
    name: string;
    createdAt: string;
  }>;
};

export default async function AskIndexPage() {
  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  let suggestions: string[] = buildPromptSuggestions([]);

  if (session?.access_token) {
    try {
      const body = await serverApiFetch<ChatListBody>(
        "/api/chats",
        session.access_token,
      );
      const first = body.chats?.[0];
      if (first) redirect(`/dashboard/ask/${first.id}`);
    } catch {
      // fall through to empty state
    }

    try {
      const filesBody = await serverApiFetch<FilesBody>(
        "/api/files",
        session.access_token,
      );
      suggestions = buildPromptSuggestions(filesBody.files ?? []);
    } catch {
      // keep the generic suggestions
    }
  }

  return <EmptyAsk suggestions={suggestions} />;
}
