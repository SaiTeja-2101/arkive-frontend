"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";

const EASE = [0.25, 0.1, 0.25, 1] as const;

const VALUES = [
  "Private by default",
  "Search by meaning",
  "Your files stay yours",
  "No folder upkeep",
] as const;

export function SocialProof() {
  const reduceMotion = useReducedMotion();

  const container: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.06,
        delayChildren: reduceMotion ? 0 : 0.15,
      },
    },
  };

  const fadeUp: Variants = {
    hidden: { opacity: 0, y: 8 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.55, ease: EASE },
    },
  };

  return (
    <section
      aria-label="Built for students and researchers"
      className="relative"
    >
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, margin: "-15%" }}
        variants={container}
        className="mx-auto max-w-[1180px] px-6 py-20 md:px-8 md:py-24"
      >
        {/* Editorial asymmetric grid — label left (4/12), names right (8/12).
            Both share the same baseline so the line reads as one sentence. */}
        <div className="grid grid-cols-1 items-baseline gap-y-6 md:grid-cols-12 md:gap-x-10">
          {/* Label — sentence-case, body type, calm contrast.
              Not an eyebrow, not a chip — a quiet sentence opener. */}
          <motion.p
            variants={fadeUp}
            className={cn(
              "md:col-span-4 lg:col-span-3",
              "font-body text-[15px] font-normal leading-[1.5] tracking-[-0.005em] text-muted",
            )}
          >
            Built for students &amp; researchers
          </motion.p>

          {/* Honest value signals — inline, weight-contrast against the label,
              separated by hairline mid-dots. No pills, no borders. */}
          <ul
            className={cn(
              "flex flex-wrap items-baseline gap-x-3 gap-y-2",
              "md:col-span-8 md:justify-end lg:col-span-9",
            )}
          >
            {VALUES.map((name, i) => (
              <motion.li
                key={name}
                variants={fadeUp}
                className="flex items-baseline"
              >
                <span
                  className={cn(
                    "font-body text-[15px] font-medium leading-[1.5]",
                    "tracking-[-0.008em] text-fg/85",
                    "transition-colors duration-300 ease-out hover:text-heading",
                  )}
                >
                  {name}
                </span>
                {i < VALUES.length - 1 && (
                  <span
                    aria-hidden
                    className="ml-3 select-none font-body text-[15px] leading-none text-fg/20"
                  >
                    ·
                  </span>
                )}
              </motion.li>
            ))}
          </ul>
        </div>
      </motion.div>
    </section>
  );
}

export default SocialProof;
