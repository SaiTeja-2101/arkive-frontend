"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import {
  ChevronDown,
  ChevronRight,
  FileText,
  Music,
  Image as ImageIcon,
  Sparkles,
} from "lucide-react";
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
          body="Arkive reads the contents of every document, slide, note, and audio file you own — then matches your search to meaning, not to filenames. Type the half-remembered idea; open the file."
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
          body="Arkive groups your files by topic, project, and timeframe automatically. Coursework finds coursework; design references find design references. You stop maintaining folder trees and start using your archive."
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
          body="Pose a question in plain language. Arkive synthesizes an answer across every relevant file in your archive and shows you exactly where each claim came from — so you can trust it, then dig into the source."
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
/* Mockup 1 — Semantic Search (query understanding)                            */
/* -------------------------------------------------------------------------- */
function SemanticSearchMockup() {
  const reduceMotion = useReducedMotion();

  const chipContainer: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.06,
        delayChildren: reduceMotion ? 0 : 0.4,
      },
    },
  };
  const chip: Variants = {
    hidden: { opacity: 0, y: 6 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } },
  };

  const chips = [
    { label: "audio files", icon: <Music size={11} strokeWidth={1.7} /> },
    { label: "2014 — 2018" },
    { label: "rock / metal" },
    { label: "high-energy" },
    { label: "distortion-heavy" },
  ];

  return (
    <MockupCard>
      <CardHeader
        left={
          <span className="inline-flex items-center gap-1.5">
            <Sparkles size={11} strokeWidth={1.7} className="text-accent" />
            query understanding
          </span>
        }
        right="86 ms"
      />

      {/* Query body */}
      <div className="px-5 py-5 md:px-6 md:py-6">
        <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
          You typed
        </div>
        <p className="mt-2 font-mono text-[14px] leading-[1.55] text-heading">
          loud guitar songs from middle school
        </p>
      </div>

      <div className="border-t border-line px-5 py-5 md:px-6 md:py-6">
        <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
          What Arkive heard
        </div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-10%" }}
          variants={chipContainer}
          className="mt-3 flex flex-wrap gap-1.5"
        >
          {chips.map((c) => (
            <motion.span
              key={c.label}
              variants={chip}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border border-accent-border bg-accent-subtle px-2.5 py-1",
                "font-mono text-[11.5px] tracking-tight text-accent",
              )}
            >
              {c.icon ?? null}
              {c.label}
            </motion.span>
          ))}
        </motion.div>
      </div>

      <div className="flex items-center justify-between border-t border-line px-5 py-3 md:px-6">
        <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-muted">
          12 matches · ranked by vibe
        </span>
        <span className="font-mono text-[11px] text-accent">→</span>
      </div>
    </MockupCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Mockup 2 — Categorization                                                   */
/* -------------------------------------------------------------------------- */
type CategoryRow = {
  label: string;
  count: number;
  open?: boolean;
  files?: { name: string; icon?: ReactNode }[];
};

const CATEGORIES: CategoryRow[] = [
  {
    label: "Coursework / DSA",
    count: 12,
    open: true,
    files: [
      {
        name: "graph-algos-class-notes.md",
        icon: <FileText size={12} strokeWidth={1.5} />,
      },
      {
        name: "dijkstra-walkthrough.pdf",
        icon: <FileText size={12} strokeWidth={1.5} />,
      },
    ],
  },
  {
    label: "Design references",
    count: 8,
    open: true,
    files: [
      {
        name: "aesthetic-board.png",
        icon: <ImageIcon size={12} strokeWidth={1.5} />,
      },
      {
        name: "ref-screenshots.zip",
        icon: <FileText size={12} strokeWidth={1.5} />,
      },
    ],
  },
  { label: "Pitch decks · spring 2026", count: 6 },
  { label: "Reading list / papers", count: 5 },
  { label: "Personal / receipts", count: 4 },
];

function CategorizationMockup() {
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
    visible: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
  };

  return (
    <MockupCard>
      <div className="flex items-baseline justify-between border-b border-line px-5 py-4 md:px-6">
        <div>
          <p className="font-heading text-[14px] font-medium text-heading">
            37 new files
          </p>
          <p className="mt-0.5 font-body text-[12.5px] text-muted">
            Auto-categorized into 6 groups
          </p>
        </div>
        <span className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
          just now
        </span>
      </div>

      <motion.ul
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-10%" }}
        variants={list}
        className="divide-y divide-line"
      >
        {CATEGORIES.map((cat) => (
          <motion.li key={cat.label} variants={row}>
            <div className="flex items-center gap-2 px-5 py-3 md:px-6">
              <span className="text-muted/70">
                {cat.open ? (
                  <ChevronDown size={13} strokeWidth={1.5} />
                ) : (
                  <ChevronRight size={13} strokeWidth={1.5} />
                )}
              </span>
              <span className="flex-1 truncate font-body text-[13.5px] font-medium text-heading">
                {cat.label}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-muted">
                {cat.count} files
              </span>
            </div>

            {cat.open && cat.files && (
              <ul className="space-y-1.5 pb-3 pl-12 pr-6">
                {cat.files.map((f) => (
                  <li
                    key={f.name}
                    className="flex items-center gap-2 text-muted"
                  >
                    {f.icon}
                    <span className="truncate font-mono text-[12px] text-fg/85">
                      {f.name}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </motion.li>
        ))}
      </motion.ul>
    </MockupCard>
  );
}

/* -------------------------------------------------------------------------- */
/* Mockup 3 — Cross-file Q&A                                                   */
/* -------------------------------------------------------------------------- */
function QnAMockup() {
  const reduceMotion = useReducedMotion();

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
      <CardHeader left="cross-file conversation" right="archive · 2.4k files" />

      {/* Question */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-10%" }}
        variants={reveal(0.2)}
        className="px-5 py-5 md:px-6 md:py-6"
      >
        <div className="flex items-center gap-2">
          <span
            aria-hidden
            className="grid h-6 w-6 place-items-center rounded-full bg-card font-heading text-[10.5px] font-semibold text-fg"
          >
            S
          </span>
          <span className="font-body text-[12px] text-muted">
            saiteja · just now
          </span>
        </div>
        <p className="mt-3 font-serif text-[18px] italic leading-[1.45] text-heading md:text-[19px]">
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
            className="grid h-6 w-6 place-items-center rounded-full bg-accent-subtle"
          >
            <Sparkles size={11} strokeWidth={1.8} className="text-accent" />
          </span>
          <span className="font-body text-[12px] text-muted">arkive</span>
        </div>
        <p className="mt-3 font-body text-[14.5px] font-light leading-[1.7] text-fg">
          You concluded that CSP wins for utility-scale baseload, but PV is now
          cheaper at every distributed scale
          <Sup>1</Sup>. Your March 14 note specifically flagged solar&apos;s
          cost-decline curve crossing CSP at the 50&nbsp;MW threshold
          <Sup>2</Sup>.
        </p>
      </motion.div>

      {/* Citations */}
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-10%" }}
        variants={reveal(0.7)}
        className="border-t border-line bg-card/40 px-5 py-3 md:px-6"
      >
        <div className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-muted">
          Sources
        </div>
        <ul className="mt-2 space-y-1">
          <Citation index={1} file="research-march.md" locator="line 47" />
          <Citation
            index={2}
            file="solar-roi-analysis.xlsx"
            locator='sheet "comparison"'
          />
        </ul>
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

function Citation({
  index,
  file,
  locator,
}: {
  index: number;
  file: string;
  locator: string;
}) {
  return (
    <li className="flex items-baseline gap-2 font-mono text-[11.5px] text-muted">
      <span className="text-accent">[{index}]</span>
      <span className="truncate text-fg/85">{file}</span>
      <span className="text-muted/70">·</span>
      <span className="truncate">{locator}</span>
    </li>
  );
}

export default Features;
