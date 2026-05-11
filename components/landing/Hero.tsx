"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import { ArrowRight, Play, Search } from "lucide-react";
import { cn } from "@/lib/utils";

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
    pre: "...scribbled in March — ",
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
            Semantic AI storage — now in beta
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
            your files — search the way you actually think.
          </motion.p>

          {/* CTAs */}
          <motion.div
            initial={reduceMotion ? false : "hidden"}
            animate="visible"
            variants={fadeUp(1.2)}
            className="mt-12 flex flex-col items-center gap-3 sm:flex-row sm:gap-2"
          >
            <motion.a
              href="#get-started"
              whileHover={reduceMotion ? undefined : { scale: 1.02 }}
              whileTap={reduceMotion ? undefined : { scale: 0.98 }}
              transition={{ duration: 0.15, ease: EASE }}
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
            </motion.a>

            <motion.a
              href="#demo"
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
              Watch demo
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
/* Mockup                                                                      */
/* -------------------------------------------------------------------------- */
function FloatingMockup({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <motion.div
      animate={
        reduceMotion ? undefined : { y: [0, -6, 0] }
      }
      transition={
        reduceMotion
          ? undefined
          : { duration: 8, ease: "easeInOut", repeat: Infinity }
      }
      className={cn(
        "overflow-hidden rounded-2xl border border-line bg-surface",
        "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_6%,transparent)_inset,0_-1px_0_0_color-mix(in_oklab,var(--heading)_2%,transparent)_inset,0_1px_2px_rgba(0,0,0,0.06),0_12px_28px_-12px_rgba(0,0,0,0.18),0_40px_80px_-28px_rgba(0,0,0,0.42)]",
      )}
    >
      <BrowserChrome />
      <SearchBar />
      <ResultsList />
    </motion.div>
  );
}

/* -- Browser chrome --------------------------------------------------------- */
function BrowserChrome() {
  return (
    <div className="relative flex h-11 items-center border-b border-line bg-card px-4">
      {/* Traffic lights — desaturated, calm */}
      <div className="flex items-center gap-1.5">
        <span className="h-[10px] w-[10px] rounded-full bg-muted/30" />
        <span className="h-[10px] w-[10px] rounded-full bg-muted/30" />
        <span className="h-[10px] w-[10px] rounded-full bg-muted/30" />
      </div>

      {/* Address pill */}
      <div className="absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-md border border-line bg-surface px-2.5 py-1 sm:flex">
        <span
          aria-hidden
          className="h-1.5 w-1.5 rounded-full bg-accent"
          style={{ opacity: 0.7 }}
        />
        <span className="font-mono text-[11px] tracking-tight text-muted">
          arkive.app
          <span className="text-muted/50">/search</span>
        </span>
      </div>

      {/* Right slot — workspace dot */}
      <div className="ml-auto flex items-center gap-2">
        <span className="hidden font-mono text-[11px] text-muted sm:inline">
          saiteja&apos;s archive
        </span>
        <span
          aria-hidden
          className="grid h-6 w-6 place-items-center rounded-full bg-accent-subtle font-heading text-[11px] font-semibold text-accent"
        >
          S
        </span>
      </div>
    </div>
  );
}

/* -- Search bar ------------------------------------------------------------- */
function SearchBar() {
  return (
    <div className="flex items-center gap-3 border-b border-line px-5 py-4 md:px-6 md:py-5">
      <Search size={16} strokeWidth={1.6} className="shrink-0 text-muted" />
      <span className="truncate font-mono text-[13px] text-heading md:text-[14px]">
        {SEARCH_QUERY}
      </span>
      <span
        aria-hidden
        className="ml-1 inline-block h-4 w-px shrink-0 animate-pulse bg-accent/70 [animation-duration:1.4s]"
      />
      <div className="ml-auto hidden items-center gap-2 sm:flex">
        <span className="rounded-md border border-line bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted">
          ⌘
        </span>
        <span className="rounded-md border border-line bg-card px-1.5 py-0.5 font-mono text-[10px] text-muted">
          K
        </span>
      </div>
    </div>
  );
}

/* -- Results ---------------------------------------------------------------- */
function ResultsList() {
  return (
    <div>
      {/* Header strip — count + sort */}
      <div className="flex items-center justify-between px-5 py-3 md:px-6">
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
          {RESULTS.length} matches · ranked by meaning
        </span>
        <span className="hidden font-mono text-[11px] text-muted sm:inline">
          287&nbsp;ms
        </span>
      </div>

      <ul className="divide-y divide-line border-t border-line">
        {RESULTS.map((r) => (
          <li
            key={r.filename}
            className="group flex items-start gap-4 px-5 py-4 transition-colors duration-200 hover:bg-card md:px-6 md:py-5"
          >
            {/* Type tile */}
            <span
              aria-hidden
              className={cn(
                "mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-md border border-line bg-card",
                "font-mono text-[10px] font-medium tracking-tight text-muted",
              )}
            >
              {r.ext}
            </span>

            {/* Filename + snippet */}
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span className="truncate font-mono text-[13px] text-heading">
                  {r.filename}
                </span>
              </div>
              <p className="mt-1 line-clamp-1 font-body text-[13px] font-light leading-[1.6] text-muted">
                <span className="opacity-70">{r.pre}</span>
                <span className="rounded bg-accent-subtle px-1 text-accent">
                  {r.matched}
                </span>
                <span className="opacity-70">{r.post}</span>
              </p>
            </div>

            {/* Match badge */}
            <span
              className={cn(
                "mt-1 inline-flex shrink-0 items-center rounded-full border border-accent-border bg-accent-subtle px-2 py-0.5",
                "font-mono text-[11px] tabular-nums text-accent",
              )}
            >
              {r.match}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default Hero;
