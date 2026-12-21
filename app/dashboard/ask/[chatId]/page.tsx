import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { serverApiFetch } from "@/lib/server-api";
import { ChatThread, type ChatMessage } from "@/components/dashboard/ChatThread";
import type { BackendFile } from "@/lib/api";
import { buildPromptSuggestions } from "@/lib/prompt-suggestions";
import type { FileChatScope } from "@/components/dashboard/FileChatSource";

export const dynamic = "force-dynamic";

type ChatDetail = {
  chat: {
    id: string;
    title: string;
    createdAt: string;
    lastMessageAt: string;
    scope: FileChatScope | null;
  };
  messages: ChatMessage[];
};

type FilesBody = { files: BackendFile[] };

export default async function ChatPage({
  params,
  searchParams,
}: {
  params: Promise<{ chatId: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const { chatId } = await params;
  const { q } = await searchParams;

  const supabase = await createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  // A transient missing session or a failed chat fetch should land on the
  // friendly empty Ask screen — never a hard "page not found".
  if (!session?.access_token) redirect("/dashboard/ask");

  let detail: ChatDetail;
  try {
    detail = await serverApiFetch<ChatDetail>(
      `/api/chats/${chatId}`,
      session.access_token,
    );
  } catch {
    redirect("/dashboard/ask");
  }

  let suggestions: ReturnType<typeof buildPromptSuggestions> | undefined;
  if (!detail.chat.scope && detail.messages.length === 0 && !q) {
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

  return (
    <ChatThread
      key={detail.chat.id}
      chatId={detail.chat.id}
      scope={detail.chat.scope}
      title={detail.chat.title}
      initialMessages={detail.messages}
      initialQuestion={q ?? null}
      suggestions={suggestions}
    />
  );
}
