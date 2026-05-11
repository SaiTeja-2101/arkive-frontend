"use client";

import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { createClient } from "@/lib/supabase/client";

const EASE = [0.25, 0.1, 0.25, 1] as const;

export function SignOutButton() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <motion.button
      type="button"
      onClick={handleSignOut}
      whileHover={reduceMotion ? undefined : { scale: 1.02 }}
      whileTap={reduceMotion ? undefined : { scale: 0.98 }}
      transition={{ duration: 0.15, ease: EASE }}
      className="inline-flex h-9 items-center rounded-full border border-line px-4 font-body text-[14px] text-fg outline-none transition-colors duration-200 hover:border-line-strong focus-visible:ring-2 focus-visible:ring-accent/40"
    >
      Sign out
    </motion.button>
  );
}
