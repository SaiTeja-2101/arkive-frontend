"use client";

import Link from "next/link";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStatus, signInWithGoogle } from "@/lib/use-auth-status";

const EASE = [0.25, 0.1, 0.25, 1] as const;

export function FinalCTA() {
  const reduceMotion = useReducedMotion();
  const auth = useAuthStatus();
  const signedIn = auth.status === "in";

  const container: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.08,
        delayChildren: reduceMotion ? 0 : 0.1,
      },
    },
  };

  const word: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.7, ease: EASE },
    },
  };

  const cta: Variants = {
    hidden: { opacity: 0, y: 12 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.6, ease: EASE },
    },
  };

  return (
    <section
      id="get-started"
      className="relative isolate overflow-hidden"
    >
      {/* Atmosphere — multi-stop wide radial so the glow never presents
          a hard edge. Top of section continues the soft sage hint left
          off by Pricing; body builds to a calm centered glow; bottom
          fades into Footer. No visible seams in either direction. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          backgroundImage:
            "radial-gradient(120% 100% at 50% 50%, color-mix(in oklab, var(--accent) 6%, transparent) 0%, color-mix(in oklab, var(--accent) 2.5%, transparent) 42%, color-mix(in oklab, var(--accent) 1%, transparent) 75%, transparent 100%)",
        }}
      />

      <div className="mx-auto max-w-[1280px] px-6 py-32 md:px-8 md:py-40 lg:py-48">
        <motion.div
          initial={reduceMotion ? false : "hidden"}
          whileInView="visible"
          viewport={{ once: true, margin: "-15%" }}
          variants={container}
          className="mx-auto flex max-w-[920px] flex-col items-center text-center"
        >
          <h2
            className={cn(
              "font-heading font-semibold text-heading",
              "text-[40px] leading-[1.04] tracking-[-0.025em]",
              "sm:text-[52px] sm:tracking-[-0.03em]",
              "md:text-[64px] md:tracking-[-0.035em]",
              "lg:text-[76px] lg:tracking-[-0.04em]",
              "xl:text-[88px]",
            )}
          >
            <span className="flex flex-wrap justify-center gap-x-[0.22em]">
              <motion.span variants={word} className="inline-block">
                Stop
              </motion.span>
              <motion.span variants={word} className="inline-block">
                searching.
              </motion.span>
            </span>
            <span
              className={cn(
                "flex flex-wrap justify-center gap-x-[0.22em]",
                "font-serif font-normal italic text-accent",
                "tracking-[-0.01em]",
              )}
            >
              <motion.span variants={word} className="inline-block">
                Start
              </motion.span>
              <motion.span variants={word} className="inline-block">
                finding.
              </motion.span>
            </span>
          </h2>

          <motion.div variants={cta} className="mt-14">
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
                    "group inline-flex h-12 items-center gap-2 rounded-full bg-accent px-6 outline-none",
                    "font-body text-[15px] font-medium text-accent-on",
                    "transition-colors duration-200 hover:bg-accent-hover",
                    "focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
                  )}
                >
                  Open your archive
                  <ArrowRight
                    size={16}
                    strokeWidth={2}
                    className="transition-transform duration-300 ease-out group-hover:translate-x-0.5"
                  />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className={cn(
                    "group inline-flex h-12 items-center gap-2 rounded-full bg-accent px-6 outline-none",
                    "font-body text-[15px] font-medium text-accent-on",
                    "transition-colors duration-200 hover:bg-accent-hover",
                    "focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
                  )}
                >
                  Start for free
                  <ArrowRight
                    size={16}
                    strokeWidth={2}
                    className="transition-transform duration-300 ease-out group-hover:translate-x-0.5"
                  />
                </button>
              )}
            </motion.div>
          </motion.div>
        </motion.div>
      </div>
    </section>
  );
}

export default FinalCTA;
