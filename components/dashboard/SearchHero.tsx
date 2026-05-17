"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { SEARCH_PLACEHOLDERS } from "./data";

const EASE = [0.25, 0.1, 0.25, 1] as const;

export function SearchHero({
  greeting,
  onOpenPalette,
}: {
  greeting: string;
  onOpenPalette: (seed?: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [placeholderIndex, setPlaceholderIndex] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    const i = window.setInterval(() => {
      setPlaceholderIndex((n) => (n + 1) % SEARCH_PLACEHOLDERS.length);
    }, 3200);
    return () => window.clearInterval(i);
  }, [reduceMotion]);

  return (
    <section className="relative">
      {/* Eyebrow + greeting */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}
      >
        <p className="font-mono text-[12px] uppercase tracking-[0.2em] text-muted">
          Workspace · Home
        </p>
        <h1
          className={cn(
            "mt-3 font-heading font-bold tracking-[-0.035em] text-heading",
            "text-[36px] leading-[1.05] md:text-[44px]",
          )}
        >
          Welcome back,{" "}
          <span className="font-serif font-normal italic text-accent tracking-[-0.018em]">
            {greeting}.
          </span>
        </h1>
        <p className="mt-4 max-w-[580px] font-body text-[16px] leading-[1.65] text-fg">
          Ten thousand files, organized so quietly you forget they&apos;re here.
          Ask in plain language — Arkive will find the rest.
        </p>
      </motion.div>

      {/* Search input — the focal element */}
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.65, ease: EASE, delay: 0.22 }}
        className="relative mt-10 max-w-[760px]"
      >
        {/* Atmospheric sage halo */}
        <div
          aria-hidden
          className="pointer-events-none absolute -inset-x-6 -inset-y-8 -z-10 rounded-[40px] blur-3xl"
          style={{
            backgroundImage:
              "radial-gradient(50% 60% at 50% 50%, color-mix(in oklab, var(--accent) 8%, transparent), transparent 80%)",
          }}
        />

        <button
          type="button"
          onClick={() => onOpenPalette()}
          className={cn(
            "group relative flex h-[72px] w-full items-center gap-4 rounded-2xl px-5 outline-none",
            "border border-line bg-surface text-left",
            "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_5%,transparent)_inset,0_1px_2px_rgba(0,0,0,0.04),0_18px_36px_-22px_rgba(0,0,0,0.34)]",
            "transition-[border-color,background-color,box-shadow] duration-300 ease-out",
            "hover:border-line-strong hover:bg-surface",
            "focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
          )}
        >
          <Search size={20} strokeWidth={1.7} className="shrink-0 text-fg" />

          <span className="relative flex-1 overflow-hidden">
            <span className="block font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
              Semantic search
            </span>
            <span className="relative mt-1 block h-[24px] overflow-hidden">
              <AnimatePresence initial={false} mode="wait">
                <motion.span
                  key={placeholderIndex}
                  initial={reduceMotion ? false : { opacity: 0, y: 8, filter: "blur(4px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -8, filter: "blur(4px)" }}
                  transition={{ duration: 0.55, ease: EASE }}
                  className="absolute inset-0 truncate font-body text-[17px] tracking-[-0.005em] text-fg"
                >
                  &ldquo;{SEARCH_PLACEHOLDERS[placeholderIndex]}&rdquo;
                </motion.span>
              </AnimatePresence>
            </span>
          </span>

          {/* Animated caret */}
          <span
            aria-hidden
            className="mr-2 inline-block h-[20px] w-px shrink-0 animate-pulse bg-accent/80 [animation-duration:1.4s]"
          />

          <span className="inline-flex shrink-0 items-center gap-1">
            <kbd className="rounded-md border border-line bg-card px-2 py-1 font-mono text-[11.5px] tracking-tight text-fg">
              ⌘
            </kbd>
            <kbd className="rounded-md border border-line bg-card px-2 py-1 font-mono text-[11.5px] tracking-tight text-fg">
              K
            </kbd>
          </span>
        </button>

        {/* Three subtle quick prompts under the search bar */}
        <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            Try
          </span>
          {[
            "papers on diffusion",
            "screenshots from april",
            "invoices last quarter",
          ].map((q, i) => (
            <motion.button
              key={q}
              type="button"
              onClick={() => onOpenPalette(q)}
              initial={reduceMotion ? false : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE, delay: 0.45 + i * 0.06 }}
              whileHover={reduceMotion ? undefined : { y: -1 }}
              className={cn(
                "font-body text-[14px] font-medium tracking-[-0.005em] text-fg outline-none",
                "transition-colors duration-200 hover:text-heading",
                "focus-visible:text-heading",
              )}
            >
              {q}
              <span aria-hidden className="ml-1 text-muted">
                ↗
              </span>
            </motion.button>
          ))}
        </div>
      </motion.div>
    </section>
  );
}

export default SearchHero;
