"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { AI_SUGGESTIONS, type AiSuggestion } from "./data";

const EASE = [0.25, 0.1, 0.25, 1] as const;

function SuggestionGlyph({ kind }: { kind: AiSuggestion["kind"] }) {
  const common = "h-[15px] w-[15px]";
  const props = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  if (kind === "duplicates") {
    return (
      <svg viewBox="0 0 24 24" className={common} {...props}>
        <rect x="8" y="8" width="11" height="11" rx="1.5" />
        <rect x="4.5" y="4.5" width="11" height="11" rx="1.5" opacity={0.55} />
      </svg>
    );
  }
  if (kind === "grouped") {
    return (
      <svg viewBox="0 0 24 24" className={common} {...props}>
        <path d="M4 9.5h5l1.6-2H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10.5a1 1 0 0 1 1-1z" />
        <path d="M9 13.5h6M9 16.5h4" opacity={0.6} />
      </svg>
    );
  }
  if (kind === "stale") {
    return (
      <svg viewBox="0 0 24 24" className={common} {...props}>
        <circle cx="12" cy="12" r="8.25" />
        <path d="M12 7.5V12l3 1.8" />
      </svg>
    );
  }
  return <Sparkles size={15} strokeWidth={1.5} />;
}

export function AISuggestions() {
  const reduceMotion = useReducedMotion();

  const wrapper: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.08,
        delayChildren: reduceMotion ? 0 : 0.35,
      },
    },
  };

  const row: Variants = {
    hidden: { opacity: 0, y: 6 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
  };

  return (
    <section className="mt-16">
      <div className="flex items-end justify-between">
        <div>
          <p className="font-mono text-[11.5px] uppercase tracking-[0.2em] text-muted">
            <span aria-hidden className="mr-2 text-accent">
              ✦
            </span>
            Quiet intelligence
          </p>
          <h2
            className={cn(
              "mt-2 font-heading font-semibold tracking-[-0.018em] text-heading",
              "text-[20px] md:text-[22px]",
            )}
          >
            What Arkive noticed today
          </h2>
        </div>
        <button
          type="button"
          className={cn(
            "hidden font-body text-[13px] font-medium tracking-[-0.003em] text-muted outline-none sm:inline-flex",
            "transition-colors duration-200 hover:text-heading",
            "focus-visible:text-heading",
          )}
        >
          all suggestions
          <span aria-hidden className="ml-1 text-muted">
            →
          </span>
        </button>
      </div>

      <motion.ul
        initial={reduceMotion ? false : "hidden"}
        whileInView="visible"
        viewport={{ once: true, margin: "-10%" }}
        variants={wrapper}
        className="mt-6 divide-y divide-line/70 border-y border-line/70"
      >
        {AI_SUGGESTIONS.map((s) => (
          <motion.li key={s.id} variants={row}>
            <button
              type="button"
              className={cn(
                "group flex w-full items-center gap-4 px-1.5 py-4 text-left outline-none",
                "transition-colors duration-200 hover:bg-card/60",
                "focus-visible:bg-card/60",
              )}
            >
              {/* Glyph tile */}
              <span
                aria-hidden
                className={cn(
                  "grid h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-card",
                  "text-muted transition-colors duration-200",
                  "group-hover:text-accent group-hover:border-accent-border",
                )}
              >
                <SuggestionGlyph kind={s.kind} />
              </span>

              {/* Main text */}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-body text-[15px] font-medium tracking-[-0.005em] text-heading">
                  {s.title}
                </span>
                <span className="mt-1 block truncate font-mono text-[12.5px] tracking-tight text-muted">
                  {s.detail}
                </span>
              </span>

              {/* Action affordance */}
              <span
                className={cn(
                  "shrink-0 font-body text-[13.5px] font-medium tracking-[-0.003em]",
                  "text-muted transition-colors duration-200",
                  "group-hover:text-accent",
                )}
              >
                {s.action}
                <span
                  aria-hidden
                  className="ml-1 inline-block transition-transform duration-200 group-hover:translate-x-0.5"
                >
                  →
                </span>
              </span>
            </button>
          </motion.li>
        ))}
      </motion.ul>
    </section>
  );
}

export default AISuggestions;
