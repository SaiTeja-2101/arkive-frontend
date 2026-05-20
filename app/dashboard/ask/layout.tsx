import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { serverApiFetch } from "@/lib/server-api";
import { AskShell, type ChatSummary } from "@/components/dashboard/AskShell";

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
  if (session?.access_token) {
    try {
      const body = await serverApiFetch<{ chats: ChatSummary[] }>(
        "/api/chats",
        session.access_token,
      );
      initialChats = body.chats ?? [];
    } catch {
      // best-effort: fall through with empty list
    }
  }

  return (
    <AskShell user={{ name: fullName, email }} initialChats={initialChats}>
      {children}
    </AskShell>
  );
}
