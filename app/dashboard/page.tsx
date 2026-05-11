import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SignOutButton } from "./SignOutButton";

export const dynamic = "force-dynamic";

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

  const apiBase = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
  let me: unknown = null;
  let meError: string | null = null;

  try {
    const meRes = await fetch(`${apiBase}/api/me`, {
      headers: { Authorization: `Bearer ${session?.access_token ?? ""}` },
      cache: "no-store",
    });
    if (meRes.ok) {
      me = await meRes.json();
    } else {
      meError = `Backend responded ${meRes.status}`;
    }
  } catch (err) {
    meError = err instanceof Error ? err.message : "Backend unreachable";
  }

  const displayName =
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined) ??
    user.email ??
    "there";

  return (
    <main className="mx-auto min-h-screen max-w-[1280px] px-6 py-24 md:px-8">
      <div className="flex items-start justify-between gap-6">
        <div>
          <p className="font-mono text-[12px] uppercase tracking-[0.18em] text-muted">
            Dashboard
          </p>
          <h1 className="mt-3 font-heading text-4xl text-heading md:text-5xl">
            Welcome,{" "}
            <span className="font-serif font-normal italic text-accent">
              {displayName}
            </span>
          </h1>
          <p className="mt-4 max-w-xl font-body text-[16px] leading-relaxed text-muted">
            You are signed in. Your files will live here{" "}
            <span className="font-serif font-normal italic text-accent">
              soon enough.
            </span>
          </p>
        </div>
        <SignOutButton />
      </div>

      <section className="mt-12 rounded-2xl border border-line bg-surface p-6">
        <p className="font-mono text-[12px] uppercase tracking-[0.18em] text-muted">
          /api/me · Express + Drizzle
        </p>
        {meError ? (
          <p className="mt-4 font-body text-[14px] text-muted">
            {meError} — make sure the backend is running on{" "}
            <code className="font-mono">{apiBase}</code>.
          </p>
        ) : (
          <pre className="mt-4 overflow-x-auto rounded-lg border border-line bg-card p-4 font-mono text-[13px] text-fg">
            {JSON.stringify(me, null, 2)}
          </pre>
        )}
      </section>
    </main>
  );
}
