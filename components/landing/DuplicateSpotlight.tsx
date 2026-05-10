"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import { ArrowRight, Bell, Check } from "lucide-react";
import { cn } from "@/lib/utils";

const EASE = [0.25, 0.1, 0.25, 1] as const;

const CAPABILITIES = [
  "byte-exact copies",
  "near-duplicate text",
  "visually similar images",
  "every connected drive",
] as const;

type DuplicateRow = {
  filename: string;
  size: string;
  location: string;
  canonical?: boolean;
};

const DUPLICATES: DuplicateRow[] = [
  {
    filename: "thesis-final-v2.pdf",
    size: "12.3 MB",
    location: "~/Documents/Thesis",
    canonical: true,
  },
  {
    filename: "thesis-final-v2 (1).pdf",
    size: "12.3 MB",
    location: "~/Downloads",
  },
  {
    filename: "thesis-FINAL.pdf",
    size: "12.3 MB",
    location: "~/Desktop",
  },
  {
    filename: "thesis-final-v2 copy.pdf",
    size: "12.3 MB",
    location: "~/Documents",
  },
  {
    filename: "thesis-final-old.pdf",
    size: "12.3 MB",
    location: "~/Downloads",
  },
];

export function DuplicateSpotlight() {
  const reduceMotion = useReducedMotion();

  const inner: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.07,
        delayChildren: reduceMotion ? 0 : 0.15,
      },
    },
  };
  const item: Variants = {
    hidden: { opacity: 0, y: 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.55, ease: EASE },
    },
  };

  return (
    <section id="duplicate-detection" className="relative">
      <div className="mx-auto max-w-[1280px] px-6 py-32 md:px-8 md:py-48">
        <motion.article
          initial={reduceMotion ? false : { opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-10%" }}
          transition={{ duration: 0.8, ease: EASE }}
          className={cn(
            "relative overflow-hidden rounded-3xl border border-line bg-surface",
            "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_3%,transparent)_inset,0_30px_70px_-40px_rgba(0,0,0,0.35)]",
          )}
        >
          {/* Soft sage halo bottom-right — keeps the asymmetry visible */}
          <div
            aria-hidden
            className="pointer-events-none absolute -bottom-24 -right-24 h-[420px] w-[420px] rounded-full blur-3xl"
            style={{
              backgroundImage:
                "radial-gradient(50% 50% at 50% 50%, color-mix(in oklab, var(--accent) 18%, transparent), transparent 70%)",
            }}
          />

          <div className="relative grid grid-cols-1 gap-12 p-8 md:p-12 lg:grid-cols-12 lg:gap-16 lg:p-16">
            {/* LEFT — copy + chips */}
            <motion.div
              initial="hidden"
              whileInView="visible"
              viewport={{ once: true, margin: "-10%" }}
              variants={inner}
              className="flex flex-col lg:col-span-5"
            >
              <motion.span
                variants={item}
                className="font-mono text-[11px] uppercase tracking-[0.18em] text-accent"
              >
                Duplicate Detection
              </motion.span>

              <motion.h2
                variants={item}
                className={cn(
                  "mt-6 font-heading font-semibold text-heading",
                  "text-[32px] leading-[1.05] tracking-[-0.025em]",
                  "md:text-[40px] md:tracking-[-0.03em]",
                  "lg:text-[44px] lg:tracking-[-0.035em]",
                )}
              >
                Five copies.{" "}
                <span className="font-serif font-normal italic text-accent">
                  One source of truth.
                </span>
              </motion.h2>

              <motion.p
                variants={item}
                className="mt-6 max-w-[440px] font-body text-[16px] font-light leading-[1.7] text-fg md:text-[16.5px]"
              >
                Arkive scans every connected drive — even the ones you forgot
                about — for exact-byte copies, near-duplicate text, and visually
                similar images. You pick what to keep; the rest gets cleaned up.
              </motion.p>

              <motion.ul
                variants={item}
                className="mt-8 flex flex-wrap gap-2"
              >
                {CAPABILITIES.map((c) => (
                  <li
                    key={c}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full border border-line bg-bg/40 px-3 py-1.5",
                      "font-mono text-[11.5px] tracking-tight text-fg/85",
                    )}
                  >
                    <span
                      aria-hidden
                      className="h-1.5 w-1.5 rounded-full bg-accent"
                    />
                    {c}
                  </li>
                ))}
              </motion.ul>
            </motion.div>

            {/* RIGHT — duplicate notification mockup */}
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-10%" }}
              transition={{ duration: 0.8, ease: EASE, delay: 0.15 }}
              className="lg:col-span-7"
            >
              <DuplicateMockup reduceMotion={!!reduceMotion} />
            </motion.div>
          </div>
        </motion.article>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Mockup                                                                      */
/* -------------------------------------------------------------------------- */
function DuplicateMockup({ reduceMotion }: { reduceMotion: boolean }) {
  const list: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.05,
        delayChildren: reduceMotion ? 0 : 0.4,
      },
    },
  };
  const row: Variants = {
    hidden: { opacity: 0, y: 6 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
  };

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-line bg-card",
        "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_4%,transparent)_inset,0_18px_50px_-30px_rgba(0,0,0,0.4)]",
      )}
    >
      {/* Header — like a notification toast */}
      <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4 md:px-6 md:py-5">
        <div className="flex items-start gap-3">
          <span
            aria-hidden
            className="relative grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent-subtle"
          >
            <Bell size={14} strokeWidth={1.7} className="text-accent" />
            {!reduceMotion && (
              <motion.span
                aria-hidden
                initial={{ opacity: 0.7, scale: 1 }}
                animate={{ opacity: 0, scale: 1.6 }}
                transition={{
                  duration: 1.4,
                  ease: "easeOut",
                  delay: 0.6,
                  repeat: 1,
                  repeatDelay: 5,
                }}
                className="absolute inset-0 rounded-full border border-accent/60"
              />
            )}
          </span>
          <div>
            <p className="font-heading text-[14px] font-medium text-heading">
              Duplicates detected
            </p>
            <p className="mt-0.5 font-body text-[12.5px] text-muted">
              5 copies of one file across 3 folders.
            </p>
          </div>
        </div>
        <span className="shrink-0 font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
          just now
        </span>
      </div>

      {/* List */}
      <motion.ul
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-10%" }}
        variants={list}
        className="divide-y divide-line"
      >
        {DUPLICATES.map((d) => (
          <motion.li
            key={d.filename}
            variants={row}
            className={cn(
              "flex items-center gap-3 px-5 py-3.5 md:px-6",
              d.canonical && "bg-accent-subtle/40",
            )}
          >
            {/* Type tile */}
            <span
              aria-hidden
              className={cn(
                "grid h-8 w-8 shrink-0 place-items-center rounded-md border font-mono text-[10px] font-medium tracking-tight",
                d.canonical
                  ? "border-accent-border bg-accent-subtle text-accent"
                  : "border-line bg-bg/40 text-muted",
              )}
            >
              PDF
            </span>

            {/* Filename + locator */}
            <div className="min-w-0 flex-1">
              <p className="truncate font-mono text-[13px] text-heading">
                {d.filename}
              </p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-muted">
                <span>{d.size}</span>
                <span className="mx-1.5 text-muted/50">·</span>
                <span>{d.location}</span>
              </p>
            </div>

            {/* Status */}
            {d.canonical ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-accent-border bg-accent-subtle px-2 py-0.5 font-mono text-[10.5px] uppercase tracking-[0.12em] text-accent">
                <Check size={10} strokeWidth={2.4} />
                Keep
              </span>
            ) : (
              <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted/70">
                duplicate
              </span>
            )}
          </motion.li>
        ))}
      </motion.ul>

      {/* Footer */}
      <div className="flex items-center justify-between gap-4 border-t border-line bg-bg/30 px-5 py-4 md:px-6">
        <div className="flex items-baseline gap-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
            Reclaim
          </span>
          <span className="font-mono text-[15px] tabular-nums text-heading">
            49.2 MB
          </span>
        </div>
        <button
          type="button"
          className={cn(
            "group inline-flex h-8 items-center gap-1.5 rounded-full bg-accent px-3 outline-none",
            "font-body text-[12.5px] font-medium text-accent-on",
            "transition-colors duration-200 hover:bg-accent-hover",
          )}
        >
          Review and clean
          <ArrowRight
            size={12}
            strokeWidth={2}
            className="transition-transform duration-300 ease-out group-hover:translate-x-0.5"
          />
        </button>
      </div>
    </div>
  );
}

export default DuplicateSpotlight;
