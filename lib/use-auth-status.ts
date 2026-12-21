"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

/** Kick off Google OAuth, returning to `next` after the callback. */
export async function signInWithGoogle(next = "/dashboard"): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback?next=${next}`,
    },
  });
  if (error) throw error;
}

export type AuthStatus = "loading" | "in" | "out";

export type AuthState = {
  status: AuthStatus;
  /** Display name / email initial for a signed-in user (best-effort). */
  name: string | null;
  /** Google avatar URL when present. */
  avatarUrl: string | null;
};

/**
 * Client-only auth status for the marketing surfaces. Reads the current session
 * once on mount and subscribes to changes so the nav swaps live on sign-in /
 * sign-out without a reload. Starts "loading" so callers can avoid a flash.
 */
export function useAuthStatus(): AuthState {
  const [state, setState] = useState<AuthState>({
    status: "loading",
    name: null,
    avatarUrl: null,
  });

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    const apply = (user: import("@supabase/supabase-js").User | null) => {
      if (!active) return;
      if (!user) {
        setState({ status: "out", name: null, avatarUrl: null });
        return;
      }
      const meta = user.user_metadata ?? {};
      const name =
        (meta.full_name as string | undefined) ??
        (meta.name as string | undefined) ??
        user.email ??
        null;
      const avatarUrl =
        (meta.avatar_url as string | undefined) ??
        (meta.picture as string | undefined) ??
        null;
      setState({ status: "in", name, avatarUrl });
    };

    void supabase.auth.getUser().then(({ data }) => apply(data.user));

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      apply(session?.user ?? null);
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return state;
}
