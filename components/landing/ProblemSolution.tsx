"use client";

import type { ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* Inline helpers — keep meaning markup local & explicit                       */
/* -------------------------------------------------------------------------- */
function Strike({ children }: { children: ReactNode }) {
  return (
    <span className="font-mono text-[0.92em] text-muted/55 line-through decoration-muted/40 decoration-[1.5px]">
      {children}
    </span>
  );
}

function Thought({ children }: { children: ReactNode }) {
  return (
    <span className="font-serif text-[1.06em] italic text-heading">
      &ldquo;{children}&rdquo;
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* Content                                                                     */
/* -------------------------------------------------------------------------- */
const OLD_WAY: ReactNode[] = [
  <>
    Forty minutes in <Strike>Downloads/</Strike> looking for the brief you wrote
    yesterday.
  </>,
  <>
    Five copies of <Strike>lecture-FINAL-v3.pdf</Strike>. None of them feel
    right.
  </>,
  <>The good summary you&apos;re sure you saved. Somewhere.</>,
  <>
    <Strike>Cmd-F</Strike> across two hundred open tabs. Still nothing.
  </>,
];

const NEW_WAY: ReactNode[] = [
  <>
    <Thought>the brief I wrote for the design review</Thought> — open in two
    seconds.
  </>,
  <>Duplicates flagged automatically. You pick which one to keep.</>,
  <>
    Ask Arkive a question; get the answer back with citations to the source
    files.
  </>,
  <>Smart cleanup tells you what&apos;s actually safe to archive.</>,
];

/* -------------------------------------------------------------------------- */
/* Section                                                                     */
/* -------------------------------------------------------------------------- */
export function ProblemSolution() {
  const reduceMotion = useReducedMotion();

  const column = (delayChildren: number): Variants => ({
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.07,
        delayChildren: reduceMotion ? 0 : delayChildren,
      },
    },
  });

  const item: Variants = {
    hidden: { opacity: 0, y: 14 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.55, ease: EASE },
    },
  };

  return (
    <section className="relative">
      <div className="mx-auto max-w-[1280px] px-6 py-24 md:px-8 md:py-32">
        <div className="grid gap-16 md:grid-cols-2 md:gap-0">
          <Column
            variant="problem"
            eyebrow="The old way"
            title={
              <>
                You wrote it.
                <br />
                You can&apos;t find it.
              </>
            }
            items={OLD_WAY}
            container={column(0)}
            item={item}
            reduceMotion={!!reduceMotion}
          />

          <Column
            variant="solution"
            eyebrow="With Arkive"
            title={
              <>
                Describe it.
                <br />
                Open it.
              </>
            }
            items={NEW_WAY}
            container={column(0)}
            item={item}
            reduceMotion={!!reduceMotion}
            className="md:border-l md:border-line md:pl-12 lg:pl-20"
            firstClassName="md:pr-12 lg:pr-20"
          />
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Column                                                                      */
/* -------------------------------------------------------------------------- */
type ColumnProps = {
  variant: "problem" | "solution";
  eyebrow: string;
  title: ReactNode;
  items: ReactNode[];
  container: Variants;
  item: Variants;
  reduceMotion: boolean;
  className?: string;
  firstClassName?: string;
};

function Column({
  variant,
  eyebrow,
  title,
  items,
  container,
  item,
  reduceMotion,
  className,
  firstClassName,
}: ColumnProps) {
  const isSolution = variant === "solution";
  const Icon = isSolution ? Plus : Minus;

  return (
    <motion.div
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, margin: "-15%" }}
      variants={container}
      className={cn(
        "flex flex-col",
        firstClassName,
        !isSolution && firstClassName,
        className,
      )}
    >
      {/* Eyebrow */}
      <motion.span
        variants={item}
        className={cn(
          "font-mono text-[11px] uppercase tracking-[0.18em]",
          isSolution ? "text-accent" : "text-muted",
        )}
      >
        {eyebrow}
      </motion.span>

      {/* Title */}
      <motion.h2
        variants={item}
        className={cn(
          "mt-6 font-heading font-semibold text-heading",
          "text-[32px] leading-[1.05] tracking-[-0.025em]",
          "md:text-[40px] md:tracking-[-0.03em]",
        )}
      >
        {title}
      </motion.h2>

      {/* List */}
      <motion.ul variants={container} className="mt-10 flex flex-col gap-4">
        {items.map((node, i) => (
          <motion.li
            key={i}
            variants={item}
            className="flex items-start gap-3"
          >
            <span
              aria-hidden
              className={cn(
                "mt-[7px] grid h-4 w-4 shrink-0 place-items-center rounded-full border",
                isSolution
                  ? "border-accent-border bg-accent-subtle text-accent"
                  : "border-line bg-transparent text-muted/60",
              )}
            >
              <Icon size={9} strokeWidth={2.2} />
            </span>
            <p
              className={cn(
                "font-body text-[15.5px] font-light leading-[1.65] md:text-[16.5px]",
                isSolution ? "text-fg" : "text-muted",
              )}
            >
              {node}
            </p>
          </motion.li>
        ))}
      </motion.ul>
    </motion.div>
  );
}

export default ProblemSolution;
