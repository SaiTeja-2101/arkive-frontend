"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { Search } from "lucide-react";
import { cn } from "@/lib/utils";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* Section                                                                     */
/* -------------------------------------------------------------------------- */
export function Features() {
  return (
    <section id="features" className="relative">
      <div className="mx-auto flex max-w-[1280px] flex-col gap-32 px-6 py-32 md:gap-48 md:px-8 md:py-48">
        <FeatureRow
          number="01"
          eyebrow="Semantic Search"
          title={
            <>
              Find files the way
              <br />
              you actually think.
            </>
          }
          body="Arkive reads the contents of every document, slide, note, and audio file you own, then matches your search to meaning, not to filenames. Type the half-remembered idea; open the file."
          mockup={<SemanticSearchMockup />}
        />

        <FeatureRow
          number="02"
          eyebrow="AI Categorization"
          title={
            <>
              Order, without
              <br />
              the housekeeping.
            </>
          }
          body="Every file you add is read and sorted into the right collection automatically: resumes, invoices, papers, notes, images, contracts, and more. You stop maintaining folder trees and start using your archive."
          mockup={<CategorizationMockup />}
          reversed
        />

        <FeatureRow
          number="03"
          eyebrow="Cross-file Q&A"
          title={
            <>
              Ask. Get the answer
              <br />
              back, with sources.
            </>
          }
          body="Pose a question in plain language. Arkive synthesizes an answer across every relevant file in your archive and shows you exactly where each claim came from, so you can trust it, then dig into the source."
          mockup={<QnAMockup />}
        />
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Row                                                                         */
/* -------------------------------------------------------------------------- */
type FeatureRowProps = {
  number: string;
  eyebrow: string;
  title: ReactNode;
  body: string;
  mockup: ReactNode;
  reversed?: boolean;
};

function FeatureRow({
  number,
  eyebrow,
  title,
  body,
  mockup,
  reversed,
}: FeatureRowProps) {
  const reduceMotion = useReducedMotion();

  const text = (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ duration: 0.7, ease: EASE }}
      className="flex max-w-[460px] flex-col"
    >
      <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
        <span className="text-fg/70">{number}</span>
        <span className="mx-2 text-muted/50">/</span>
        {eyebrow}
      </span>
      <h2
        className={cn(
          "mt-6 font-heading font-semibold text-heading",
          "text-[32px] leading-[1.05] tracking-[-0.025em]",
          "md:text-[40px] md:tracking-[-0.03em]",
          "lg:text-[48px] lg:tracking-[-0.035em]",
        )}
      >
        {title}
      </h2>
      <p className="mt-6 font-body text-[16.5px] font-light leading-[1.7] text-fg md:text-[17.5px]">
        {body}
      </p>
    </motion.div>
  );

  const visual = (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ duration: 0.8, ease: EASE, delay: 0.15 }}
      className={cn(
        "relative w-full",
        reversed ? "md:justify-self-start" : "md:justify-self-end",
      )}
    >
      <div className="mx-auto w-full max-w-[520px]">{mockup}</div>
    </motion.div>
  );

  return (
    <div className="grid items-center gap-12 md:grid-cols-2 md:gap-16 lg:gap-24">
      {reversed ? (
        <>
          <div className="md:order-1">{visual}</div>
          <div className="md:order-2">{text}</div>
        </>
      ) : (
        <>
          {text}
          {visual}
        </>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Shared mockup container                                                     */
/* -------------------------------------------------------------------------- */
function MockupCard({ children }: { children: ReactNode }) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-line bg-surface",
        "shadow-[0_1px_0_0_color-mix(in_oklab,var(--heading)_3%,transparent)_inset,0_18px_50px_-30px_rgba(0,0,0,0.3)]",
      )}
    >
      {children}
    </div>
  );
}

function CardHeader({
  left,
  right,
}: {
  left: ReactNode;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between border-b border-line px-5 py-3 md:px-6">
      <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
        {left}
      </span>
      {right && (
        <span className="font-mono text-[10.5px] text-muted/80">{right}</span>
      )}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Mockup 1 — Semantic Search (the real ⌘K palette, results)                   */
/* -------------------------------------------------------------------------- */
type SearchHit = {
  ext: "PDF" | "MD" | "DOCX";
  name: string;
  pre: string;
  hit: string;
  post: string;
};

const SEARCH_HITS: SearchHit[] = [
  {
    ext: "PDF",
    name: "operating-systems-midterm.pdf",
    pre: "...the four ",
    hit: "conditions for deadlock",
    post: " and how to break them...",
  },
  {
    ext: "MD",
    name: "os-revision-notes.md",
    pre: "...safe-state check via the ",
    hit: "banker's algorithm",
    post: " before granting...",
  },
  {
    ext: "DOCX",
    name: "concurrency-cheatsheet.docx",
    pre: "...prefer lock ordering to avoid ",
    hit: "circular wait",
    post: " entirely...",
  },
];

function SemanticSearchMockup() {
  const reduceMotion = useReducedMotion();

  const list: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.06,
        delayChildren: reduceMotion ? 0 : 0.35,
      },
    },
  };
  const row: Variants = {
    hidden: { opacity: 0, y: 6 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
  };

  return (
    <MockupCard>
      {/* Input row */}
      <div className="flex items-center gap-3 border-b border-line px-5 py-4 md:px-6">
        <Search size={17} strokeWidth={1.7} className="shrink-0 text-fg" />
        <span className="flex-1 truncate font-body text-[14.5px] tracking-[-0.005em] text-heading">
          how does the OS avoid deadlock
        </span>
        <span className="hidden font-mono text-[11px] text-muted sm:inline">
          ranked by meaning
        </span>
      </div>

      {/* Section label + results */}
      <p className="px-5 pb-1 pt-3 font-mono text-[11px] uppercase tracking-[0.2em] text-muted md:px-6">
        Files
      </p>
      <motion.ul
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-10%" }}
        variants={list}
        className="pb-1"
      >
        {SEARCH_HITS.map((r, i) => (
          <motion.li
            key={r.name}
            variants={row}
            className={cn(
              "flex items-start gap-3 px-4 py-2.5 md:px-5",
              i === 0 && "bg-card/60",
            )}
          >
            <TypeTile ext={r.ext} />
            <div className="min-w-0 flex-1">
              <span className="block truncate font-mono text-[13px] text-heading">
                {r.name}
              </span>
              <p className="mt-0.5 line-clamp-1 font-body text-[12.5px] font-light leading-[1.55] text-muted">
                <span className="opacity-80">{r.pre}</span>
                <span className="rounded-[3px] bg-accent-subtle px-[3px] text-accent">
                  {r.hit}
                </span>
                <span className="opacity-80">{r.post}</span>
              </p>
            </div>
          </motion.li>
        ))}
      </motion.ul>

      <div className="flex items-center justify-between border-t border-line px-5 py-3 md:px-6">
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
          {SEARCH_HITS.length} results · ranked by meaning
        </span>
        <span className="font-mono text-[11px] text-muted">⌘K</span>
      </div>
    </MockupCard>
  );
}

/* Compact file-type tile used in the search + categorization mockups. */
function TypeTile({ ext }: { ext: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-card",
        "font-mono text-[10.5px] font-medium tracking-tight",
        ext === "MD" ? "text-accent" : "text-fg",
      )}
    >
      {ext}
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Mockup 2 — Categorization (the real fixed auto-collections)                 */
/* -------------------------------------------------------------------------- */
const AUTO_COLLECTIONS: { name: string; count: number }[] = [
  { name: "Resumes", count: 4 },
  { name: "Invoices", count: 9 },
  { name: "Papers", count: 12 },
  { name: "Notes", count: 7 },
  { name: "Images", count: 23 },
  { name: "Contracts", count: 3 },
];

function AutoGlyph() {
  return (
    <span
      aria-hidden
      className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-accent-border bg-accent-subtle text-accent"
    >
      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3 21 8 12 13 3 8z" />
        <path d="M3 12.5 12 17.5 21 12.5" />
        <path d="M3 17 12 22 21 17" />
      </svg>
    </span>
  );
}

function CategorizationMockup() {
  const reduceMotion = useReducedMotion();

  const grid: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.05,
        delayChildren: reduceMotion ? 0 : 0.3,
      },
    },
  };
  const cell: Variants = {
    hidden: { opacity: 0, y: 8 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
  };

  return (
    <MockupCard>
      <div className="flex items-baseline justify-between border-b border-line px-5 py-4 md:px-6">
        <div>
          <p className="font-heading text-[14px] font-medium text-heading">
            Sorted automatically
          </p>
          <p className="mt-0.5 font-body text-[12.5px] text-muted">
            58 files across 8 collections
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.16em] text-accent">
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-accent" />
          auto
        </span>
      </div>

      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-10%" }}
        variants={grid}
        className="grid grid-cols-2 gap-2.5 p-4 md:p-5"
      >
        {AUTO_COLLECTIONS.map((c) => (
          <motion.div
            key={c.name}
            variants={cell}
            className="flex items-center gap-3 rounded-xl border border-line bg-bg/40 px-3 py-3"
          >
            <AutoGlyph />
            <div className="min-w-0">
              <p className="truncate font-body text-[13px] font-medium text-heading">
                {c.name}
              </p>
              <p className="font-mono text-[11px] tabular-nums text-muted">
                {c.count} files
              </p>
            </div>
          </motion.div>
        ))}
      </motion.div>
    </MockupCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Mockup 3 — Cross-file Q&A                                                   */
/* -------------------------------------------------------------------------- */
function QnAMockup() {
  const reveal = (delay: number): Variants => ({
    hidden: { opacity: 0, y: 8 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.55, ease: EASE, delay },
    },
  });

  return (
    <MockupCard>
      <CardHeader left="Atlas · cross-file Q&A" right="your archive" />

      {/* Question */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-10%" }}
        variants={reveal(0.2)}
        className="px-5 py-5 md:px-6 md:py-6"
      >
        <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
          You asked
        </span>
        <p className="mt-2.5 font-serif text-[18px] italic leading-[1.45] text-heading md:text-[19px]">
          &ldquo;what did i conclude about the trade-offs of CSP vs PV solar in
          march?&rdquo;
        </p>
      </motion.div>

      {/* Answer */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-10%" }}
        variants={reveal(0.45)}
        className="border-t border-line px-5 py-5 md:px-6 md:py-6"
      >
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="grid h-6 w-6 place-items-center rounded-full bg-accent-subtle text-accent"
          >
            <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" aria-hidden>
              <path d="M12 2 13.4 9.2 20.5 8.2 14.9 12 20.5 15.8 13.4 14.8 12 22 10.6 14.8 3.5 15.8 9.1 12 3.5 8.2 10.6 9.2z" />
            </svg>
          </span>
          <span className="font-heading text-[12.5px] font-semibold tracking-[-0.01em] text-heading">
            Atlas
          </span>
        </div>
        <p className="mt-3 font-body text-[14.5px] font-light leading-[1.7] text-fg">
          You concluded that CSP wins for utility-scale baseload, but PV is now
          cheaper at every distributed scale
          <Sup>1</Sup>. Your March 14 note specifically flagged solar&apos;s
          cost-decline curve crossing CSP at the 50&nbsp;MW threshold
          <Sup>2</Sup>.
        </p>
      </motion.div>

      {/* Sources — compact mini-cards, matching the real Atlas thread */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-10%" }}
        variants={reveal(0.7)}
        className="border-t border-line bg-card/40 px-5 py-4 md:px-6"
      >
        <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
          Sources · 2
        </div>
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <SourceCard index={1} ext="MD" file="research-march.md" meta="MD · 18 KB" />
          <SourceCard index={2} ext="XLSX" file="solar-roi-analysis.xlsx" meta="XLSX · 64 KB" />
        </div>
      </motion.div>
    </MockupCard>
  );
}

function Sup({ children }: { children: ReactNode }) {
  return (
    <sup className="ml-0.5 font-mono text-[10px] font-medium text-accent">
      [{children}]
    </sup>
  );
}

function SourceCard({
  index,
  ext,
  file,
  meta,
}: {
  index: number;
  ext: string;
  file: string;
  meta: string;
}) {
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-line bg-surface px-2.5 py-2">
      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-accent-subtle font-mono text-[10px] font-semibold text-accent">
        {index}
      </span>
      <span
        aria-hidden
        className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line bg-card font-mono text-[9px] font-medium tracking-tight text-fg"
      >
        {ext}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-mono text-[12px] text-heading">{file}</p>
        <p className="truncate font-mono text-[10.5px] text-muted">{meta}</p>
      </div>
    </div>
  );
}

export default Features;
