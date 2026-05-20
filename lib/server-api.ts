import "server-only";

/* -------------------------------------------------------------------------- */
/* Authenticated server-side fetch against arkive-backend.                     */
/* Mirrors `apiFetch` from lib/api.ts but for Server Components — caller       */
/* passes the Supabase access token explicitly because cookies/session live    */
/* in the server-side Supabase client.                                         */
/* -------------------------------------------------------------------------- */

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

export async function serverApiFetch<T>(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status} ${text}`.trim());
  }
  return (await res.json()) as T;
}
