"use client";

import Link from "next/link";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { ArrowRight, Play, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStatus, signInWithGoogle } from "@/lib/use-auth-status";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* Headline word data                                                          */
/* -------------------------------------------------------------------------- */
type Word = { text: string; emphasized?: boolean };
const LINE_ONE: Word[] = [{ text: "Your" }, { text: "files," }];
const LINE_TWO: Word[] = [
  { text: "finally", emphasized: true },
  { text: "findable." },
];

/* -------------------------------------------------------------------------- */
/* Mockup data — semantic search demonstration                                 */
/* -------------------------------------------------------------------------- */
const SEARCH_QUERY = "research papers on diffusion models i read last spring";

type Result = {
  ext: "PDF" | "MD" | "DOCX" | "KEY";
  filename: string;
  pre: string;
  matched: string;
  post: string;
  match: number;
};

const RESULTS: Result[] = [
  {
    ext: "PDF",
    filename: "denoising-diffusion-probabilistic.pdf",
    pre: "...forward and reverse Markov chain for ",
    matched: "probabilistic generative modeling",
    post: " of high-resolution images...",
    match: 96,
  },
  {
    ext: "MD",
    filename: "score-based-models-notes.md",
    pre: "...scribbled in March, ",
    matched: "stochastic differential equations",
    post: " applied to the noise schedule...",
    match: 91,
  },
  {
    ext: "PDF",
    filename: "imagen-paper-annotated.pdf",
    pre: "...architecture relies on ",
    matched: "cascaded super-resolution diffusion",
    post: " stages stacked end-to-end...",
    match: 84,
  },
  {
    ext: "DOCX",
    filename: "latent-diffusion-summary.docx",
    pre: "...trained against a ",
    matched: "VAE-encoded latent space",
    post: " rather than raw pixels...",
    match: 78,
  },
];

/* -------------------------------------------------------------------------- */
/* Hero                                                                        */
/* -------------------------------------------------------------------------- */
export function Hero() {
  const reduceMotion = useReducedMotion();
  const auth = useAuthStatus();
  const signedIn = auth.status === "in";

  const headline: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.09,
        delayChildren: reduceMotion ? 0 : 0.2,
      },
    },
  };

  const word: Variants = {
    hidden: { opacity: 0, y: 24 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.7, ease: EASE },
    },
  };

  const fadeUp = (delay: number): Variants => ({
    hidden: { opacity: 0, y: 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.6, ease: EASE, delay },
    },
  });

  return (
    <section
      id="hero"
      className="relative isolate overflow-hidden pt-[136px] pb-[88px] md:pt-[152px] md:pb-[128px]"
    >
      {/* Atmosphere — 2 volumetric rays + centered sage ambient (in globals.css) */}
      <div
        aria-hidden
        className="hero-glow pointer-events-none absolute inset-0 -z-10"
      />

      <div className="mx-auto max-w-[1280px] px-6 md:px-8">
        {/* Centered text column */}
        <div className="mx-auto flex max-w-[900px] flex-col items-center text-center">
          {/* Badge */}
          <motion.div
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
            variants={fadeUp(0)}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border border-accent-border bg-accent-subtle px-3 py-1.5",
              "font-body text-[12px] font-medium tracking-tight text-accent",
            )}
          >
            <span aria-hidden className="text-[10px] leading-none">
              ✦
            </span>
            Semantic AI storage · now in beta
          </motion.div>

          {/* Headline */}
          <motion.h1
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
            variants={headline}
            className={cn(
              "mt-10 font-heading font-bold text-heading",
              "text-[44px] leading-[1.02] tracking-[-0.025em]",
              "sm:text-[56px] sm:tracking-[-0.03em]",
              "md:text-[64px] md:tracking-[-0.035em]",
              "lg:text-[72px] lg:tracking-[-0.038em]",
              "xl:text-[80px] xl:tracking-[-0.04em]",
            )}
          >
            <span className="flex flex-wrap justify-center gap-x-[0.22em]">
              {LINE_ONE.map((w, i) => (
                <motion.span
                  key={`l1-${i}`}
                  variants={word}
                  className="inline-block"
                >
                  {w.text}
                </motion.span>
              ))}
            </span>
            <span className="flex flex-wrap justify-center gap-x-[0.22em]">
              {LINE_TWO.map((w, i) => (
                <motion.span
                  key={`l2-${i}`}
                  variants={word}
                  className={cn(
                    "inline-block",
                    w.emphasized &&
                      "font-serif font-normal italic text-accent tracking-[-0.018em]",
                  )}
                >
                  {w.text}
                </motion.span>
              ))}
            </span>
          </motion.h1>

          {/* Subtext */}
          <motion.p
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
            variants={fadeUp(1.05)}
            className="mt-9 max-w-[640px] font-body text-[17px] font-light leading-[1.7] text-fg md:text-[18px]"
          >
            Stop hunting through folders. Arkive understands what&apos;s inside
            your files, so you can search the way you actually think.
          </motion.p>

          {/* CTAs */}
          <motion.div
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
            variants={fadeUp(1.2)}
            className="mt-12 flex flex-col items-center gap-3 sm:flex-row sm:gap-2"
          >
            <motion.div
              whileHover={reduceMotion ? undefined : { scale: 1.02 }}
              whileTap={reduceMotion ? undefined : { scale: 0.98 }}
              transition={{ duration: 0.15, ease: EASE }}
              className="inline-block"
            >
              {signedIn ? (
                <Link
                  href="/dashboard"
                  className={cn(
                    "group inline-flex h-11 items-center gap-1.5 rounded-full bg-accent px-5 outline-none",
                    "font-body text-[14px] font-medium text-accent-on",
                    "transition-colors duration-200 hover:bg-accent-hover",
                    "focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
                  )}
                >
                  Open your archive
                  <ArrowRight
                    size={15}
                    strokeWidth={2}
                    className="transition-transform duration-300 ease-out group-hover:translate-x-0.5"
                  />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className={cn(
                    "group inline-flex h-11 items-center gap-1.5 rounded-full bg-accent px-5 outline-none",
                    "font-body text-[14px] font-medium text-accent-on",
                    "transition-colors duration-200 hover:bg-accent-hover",
                    "focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
                  )}
                >
                  Start for free
                  <ArrowRight
                    size={15}
                    strokeWidth={2}
                    className="transition-transform duration-300 ease-out group-hover:translate-x-0.5"
                  />
                </button>
              )}
            </motion.div>

            <motion.a
              href="#how-it-works"
              whileHover={reduceMotion ? undefined : { scale: 1.02 }}
              whileTap={reduceMotion ? undefined : { scale: 0.98 }}
              transition={{ duration: 0.15, ease: EASE }}
              className={cn(
                "group inline-flex h-11 items-center gap-2 rounded-full px-5 outline-none",
                "font-body text-[14px] font-medium text-fg",
                "transition-colors duration-200 hover:text-heading",
                "focus-visible:ring-2 focus-visible:ring-accent/40",
              )}
            >
              <span
                aria-hidden
                className="grid h-5 w-5 place-items-center rounded-full border border-line transition-colors duration-200 group-hover:border-line-strong"
              >
                <Play size={9} strokeWidth={0} fill="currentColor" />
              </span>
              See how it works
            </motion.a>
          </motion.div>

          {/* Trust strip */}
          <motion.p
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
            variants={fadeUp(1.35)}
            className="mt-8 font-body text-[13px] text-muted"
          >
            No credit card required
            <span aria-hidden className="mx-2 text-muted/50">
              ·
            </span>
            5 GB free forever
            <span aria-hidden className="mx-2 text-muted/50">
              ·
            </span>
            Setup in 60 seconds
          </motion.p>
        </div>

        {/* Mockup */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 32 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE, delay: 1.4 }}
          className="relative mx-auto mt-24 max-w-[1100px] md:mt-36"
        >
          {/* Outer ambient wash — wide, soft, atmospheric */}
          <div
            aria-hidden
            className="pointer-events-none absolute -inset-x-10 -inset-y-20 -z-10 rounded-[64px] blur-3xl"
            style={{
              backgroundImage:
                "radial-gradient(60% 55% at 50% 45%, color-mix(in oklab, var(--accent) 7%, transparent), transparent 80%)",
            }}
          />
          {/* Inner halo — tighter sage glow integrating mockup with atmosphere */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-12 -inset-y-8 -z-10 rounded-[40px] blur-3xl"
            style={{
              backgroundImage:
                "radial-gradient(60% 50% at 50% 40%, color-mix(in oklab, var(--accent) 14%, transparent), transparent 75%)",
            }}
          />
          <FloatingMockup reduceMotion={!!reduceMotion} />
        </motion.div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Mockup — a faithful render of Arkive's ⌘K command palette                   */
/* -------------------------------------------------------------------------- */
function FloatingMockup({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <motion.div
      animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
      transition={
        reduceMotion
          ? undefined
          : { duration: 8, ease: "easeInOut", repeat: Infinity }
      }
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border border-line bg-surface",
        "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_7%,transparent)_inset,0_-1px_0_0_color-mix(in_oklab,var(--heading)_2%,transparent)_inset,0_1px_2px_rgba(0,0,0,0.06),0_18px_40px_-18px_rgba(0,0,0,0.28),0_50px_100px_-34px_rgba(0,0,0,0.48)]",
      )}
    >
      <PaletteInput />
      <PaletteResults />
      <PaletteFooter />
    </motion.div>
  );
}

/* -- Input row (mirrors CommandPalette's input) ----------------------------- */
function PaletteInput() {
  return (
    <div className="flex items-center gap-3 border-b border-line/80 px-5 py-4">
      <Search size={18} strokeWidth={1.7} className="shrink-0 text-fg" />
      <span className="flex-1 truncate font-body text-[15px] tracking-[-0.005em] text-heading md:text-[16px]">
        {SEARCH_QUERY}
      </span>
      <span className="hidden font-mono text-[11.5px] text-muted sm:inline">
        ranked by meaning
      </span>
      <span className="ml-1 hidden items-center gap-1 sm:flex">
        <kbd className="rounded border border-line bg-card px-1.5 py-0.5 font-mono text-[10.5px] text-fg">
          ⌘
        </kbd>
        <kbd className="rounded border border-line bg-card px-1.5 py-0.5 font-mono text-[10.5px] text-fg">
          K
        </kbd>
      </span>
    </div>
  );
}

/* -- Results ---------------------------------------------------------------- */
function PaletteResults() {
  return (
    <div className="py-1">
      <p className="px-5 pb-2 pt-3 font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
        Files
      </p>
      <ul>
        {RESULTS.map((r, i) => (
          <li
            key={r.filename}
            className={cn(
              "flex items-start gap-3.5 px-3 py-2.5 md:px-4",
              // First row "selected", like the palette's keyboard highlight.
              i === 0 && "bg-card/70",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-card",
                "font-mono text-[10.5px] font-medium tracking-tight",
                r.ext === "MD" ? "text-accent" : "text-fg",
              )}
            >
              {r.ext}
            </span>

            <div className="min-w-0 flex-1">
              <span className="block truncate font-mono text-[13px] text-heading">
                {r.filename}
              </span>
              <p className="mt-0.5 line-clamp-1 font-body text-[12.5px] font-light leading-[1.55] text-muted">
                <span className="opacity-80">{r.pre}</span>
                <span className="rounded-[3px] bg-accent-subtle px-[3px] text-accent">
                  {r.matched}
                </span>
                <span className="opacity-80">{r.post}</span>
              </p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* -- Footer (mirrors CommandPalette's kbd hints) ---------------------------- */
function PaletteFooter() {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-line/80 bg-bg/60 px-4 py-3">
      <div className="flex items-center gap-4 font-mono text-[11.5px] text-muted">
        <span className="inline-flex items-center gap-1.5">
          <kbd className="rounded border border-line bg-card px-1.5 py-0.5 text-[10.5px] text-fg">
            ↑↓
          </kbd>
          navigate
        </span>
        <span className="hidden items-center gap-1.5 sm:inline-flex">
          <kbd className="rounded border border-line bg-card px-1.5 py-0.5 text-[10.5px] text-fg">
            ↵
          </kbd>
          open
        </span>
        <span className="hidden items-center gap-1.5 sm:inline-flex">
          <kbd className="rounded border border-line bg-card px-1.5 py-0.5 text-[10.5px] text-fg">
            esc
          </kbd>
          close
        </span>
      </div>
      <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
        {RESULTS.length} results
      </span>
    </div>
  );
}

export default Hero;
