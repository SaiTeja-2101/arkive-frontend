"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";

const EASE = [0.25, 0.1, 0.25, 1] as const;

const INSTITUTIONS = [
  "IIITDM",
  "IIT Bombay",
  "NIT Trichy",
  "BITS Pilani",
  "VIT",
] as const;

export function SocialProof() {
  const reduceMotion = useReducedMotion();

  const container: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.05,
        delayChildren: reduceMotion ? 0 : 0.15,
      },
    },
  };

  const item: Variants = {
    hidden: { opacity: 0, y: 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: EASE },
    },
  };

  const labelVariant: Variants = {
    hidden: { opacity: 0, y: 8 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.5, ease: EASE },
    },
  };

  return (
    <section
      aria-label="Trusted by students at top engineering institutes"
      className="border-y border-line"
    >
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-15%" }}
        variants={container}
        className={cn(
          "mx-auto flex max-w-[1280px] flex-col items-center gap-6 px-6 py-16",
          "md:flex-row md:items-center md:justify-between md:gap-10 md:px-8",
        )}
      >
        {/* Label */}
        <motion.span
          variants={labelVariant}
          className={cn(
            "shrink-0 font-mono text-[11px] uppercase tracking-[0.18em] text-muted",
            "text-center md:text-left",
          )}
        >
          Trusted by students at
        </motion.span>

        {/* Pills */}
        <ul
          className={cn(
            "flex flex-wrap items-center justify-center gap-x-3 gap-y-2",
            "md:justify-end",
          )}
        >
          {INSTITUTIONS.map((name) => (
            <motion.li key={name} variants={item}>
              <span
                className={cn(
                  "inline-flex h-7 items-center rounded-full border border-line bg-transparent px-3",
                  "font-body text-[13px] font-medium tracking-tight text-fg/85",
                  "transition-colors duration-200",
                  "hover:border-line-strong hover:bg-card hover:text-heading",
                )}
              >
                {name}
              </span>
            </motion.li>
          ))}
        </ul>
      </motion.div>
    </section>
  );
}

export default SocialProof;
