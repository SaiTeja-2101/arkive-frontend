"use client";

import { motion, useReducedMotion, type Variants } from "framer-motion";
import { cn } from "@/lib/utils";

const EASE = [0.25, 0.1, 0.25, 1] as const;

type Step = {
  number: string;
  title: string;
  body: string;
};

const STEPS: Step[] = [
  {
    number: "01",
    title: "Upload anything",
    body: "Drag a folder, sync a drive, or forward email attachments. Arkive accepts every common file type — documents, slides, images, audio, PDFs, code.",
  },
  {
    number: "02",
    title: "AI goes to work",
    body: "In the background, Arkive reads, transcribes, and indexes the meaning of every file. Categories form themselves; duplicates surface; everything becomes searchable.",
  },
  {
    number: "03",
    title: "Find anything instantly",
    body: "Type a half-remembered idea. Ask a question. Your archive answers in milliseconds — with the source files attached so you can trust it.",
  },
];

export function HowItWorks() {
  const reduceMotion = useReducedMotion();

  const numeral: Variants = {
    hidden: { opacity: 0, y: 16 },
    visible: (delay: number) => ({
      opacity: 1,
      y: 0,
      transition: { duration: 0.7, ease: EASE, delay },
    }),
  };

  return (
    <section id="how-it-works" className="relative">
      <div className="mx-auto max-w-[1280px] px-6 py-32 md:px-8 md:py-48">
        {/* Section header */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-15%" }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mx-auto max-w-[760px] text-center"
        >
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            How it works
          </span>
          <h2
            className={cn(
              "mt-6 font-heading font-semibold text-heading",
              "text-[32px] leading-[1.05] tracking-[-0.025em]",
              "md:text-[44px] md:tracking-[-0.03em]",
              "lg:text-[48px] lg:tracking-[-0.035em]",
            )}
          >
            It takes three steps.{" "}
            <span className="font-serif font-normal italic text-accent">
              Then it disappears.
            </span>
          </h2>
        </motion.div>

        {/* Steps */}
        <div className="relative mt-24 md:mt-32">
          {/* Connecting line — md+ only */}
          <motion.div
            aria-hidden
            initial={reduceMotion ? false : { scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, margin: "-15%" }}
            transition={{ duration: 1.4, ease: EASE, delay: 0.1 }}
            style={{ originX: 0 }}
            className={cn(
              "pointer-events-none absolute left-0 right-0 hidden h-px bg-line md:block",
              // sits at the visual center of the numeral row (numeral height ~120px → center ~60px)
              "top-[60px] lg:top-[72px]",
            )}
          />

          <div className="grid grid-cols-1 gap-16 md:grid-cols-3 md:gap-8 lg:gap-12">
            {STEPS.map((step, i) => (
              <motion.div
                key={step.number}
                initial={reduceMotion ? false : "hidden"}
                whileInView="visible"
                viewport={{ once: true, margin: "-15%" }}
                custom={0.15 * i + 0.1}
                variants={numeral}
                className="relative flex flex-col"
              >
                {/* Numeral — punches through the connecting line */}
                <div className="relative z-10 inline-flex items-center md:h-[120px] lg:h-[144px]">
                  <span
                    aria-hidden
                    className={cn(
                      "inline-block bg-bg pr-4 leading-none",
                      "font-serif italic text-heading",
                      "text-[80px] tracking-[-0.04em]",
                      "md:text-[96px]",
                      "lg:text-[120px]",
                    )}
                  >
                    {step.number}
                  </span>
                </div>

                {/* Eyebrow */}
                <span className="mt-2 font-mono text-[11px] uppercase tracking-[0.18em] text-muted md:mt-4">
                  Step {step.number}
                </span>

                {/* Title */}
                <h3
                  className={cn(
                    "mt-3 font-heading font-semibold text-heading",
                    "text-[22px] leading-[1.15] tracking-[-0.02em]",
                    "md:text-[24px]",
                  )}
                >
                  {step.title}
                </h3>

                {/* Body */}
                <p className="mt-3 max-w-[320px] font-body text-[15px] font-light leading-[1.65] text-fg md:text-[15.5px]">
                  {step.body}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export default HowItWorks;
