"use client";

import { useEffect, useState } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
} from "framer-motion";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";

const EASE = [0.25, 0.1, 0.25, 1] as const;

const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
  { label: "Blog", href: "#blog" },
];

const LEGAL_LINKS = [
  { label: "Privacy", href: "#privacy" },
  { label: "Terms", href: "#terms" },
];

function GithubMark({ size = 14 }: { size?: number }) {
  return (
    <svg
      role="img"
      aria-hidden
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      className="shrink-0"
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.467-2.381 1.235-3.221-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.4 3-.405 1.02.005 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.911 1.23 3.221 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function Wordmark() {
  return (
    <span className="font-heading text-[16px] font-semibold tracking-tight text-heading">
      Ark
      <span className="relative inline-block">
        <span className="relative z-10">i</span>
        <span
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-[5px] h-[4.5px] w-[4.5px] -translate-x-1/2 rounded-full bg-accent"
        />
      </span>
      ve
    </span>
  );
}

function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => setMounted(true), []);

  const isDark = mounted ? resolvedTheme === "dark" : true;
  const next = isDark ? "light" : "dark";

  return (
    <button
      type="button"
      aria-label={`Switch to ${next} mode`}
      onClick={() => setTheme(next)}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted outline-none",
        "transition-colors duration-200 hover:border-line-strong hover:text-heading",
        "focus-visible:ring-2 focus-visible:ring-accent/40",
      )}
    >
      <AnimatePresence initial={false} mode="wait">
        {mounted ? (
          <motion.span
            key={isDark ? "moon" : "sun"}
            initial={reduceMotion ? false : { opacity: 0, rotate: -20 }}
            animate={{ opacity: 1, rotate: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, rotate: 20 }}
            transition={{ duration: 0.18, ease: EASE }}
            className="grid place-items-center"
          >
            {isDark ? (
              <Moon size={14} strokeWidth={1.7} />
            ) : (
              <Sun size={14} strokeWidth={1.7} />
            )}
          </motion.span>
        ) : (
          <span className="h-3.5 w-3.5" aria-hidden />
        )}
      </AnimatePresence>
    </button>
  );
}

export function Footer() {
  const reduceMotion = useReducedMotion();

  return (
    <motion.footer
      initial={reduceMotion ? false : { opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ duration: 0.6, ease: EASE }}
      className="relative border-t border-line"
    >
      <div className="mx-auto max-w-[1280px] px-6 md:px-8">
        {/* Top row */}
        <div
          className={cn(
            "flex flex-col gap-8 py-12",
            "md:flex-row md:items-center md:justify-between md:gap-6",
          )}
        >
          {/* Left — wordmark */}
          <a
            href="#"
            aria-label="Arkive home"
            className="inline-flex items-baseline rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
          >
            <Wordmark />
          </a>

          {/* Center — nav */}
          <nav
            aria-label="Footer"
            className="flex flex-wrap items-center gap-x-7 gap-y-3"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className={cn(
                  "font-body text-[13px] text-muted outline-none",
                  "transition-colors duration-200 hover:text-heading",
                  "focus-visible:text-heading focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:rounded-sm",
                )}
              >
                {link.label}
              </a>
            ))}
          </nav>

          {/* Right — utilities */}
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <a
              href="https://github.com/SaiTeja-2101/arkive"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Arkive on GitHub"
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted outline-none",
                "transition-colors duration-200 hover:border-line-strong hover:text-heading",
                "focus-visible:ring-2 focus-visible:ring-accent/40",
              )}
            >
              <GithubMark size={14} />
            </a>
          </div>
        </div>

        {/* Bottom row */}
        <div
          className={cn(
            "flex flex-col gap-3 border-t border-line py-6",
            "md:flex-row md:items-center md:justify-between",
          )}
        >
          <p className="font-mono text-[11.5px] text-muted">
            © 2026 Arkive. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {LEGAL_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="font-body text-[12px] text-muted transition-colors duration-200 hover:text-heading"
              >
                {link.label}
              </a>
            ))}
            <a
              href="#status"
              className="inline-flex items-center gap-2 font-body text-[12px] text-muted transition-colors duration-200 hover:text-heading"
            >
              <span aria-hidden className="relative grid h-2 w-2 place-items-center">
                <span className="absolute inset-0 rounded-full bg-accent" />
                <span className="absolute inset-0 animate-ping rounded-full bg-accent opacity-60" />
              </span>
              All systems operational
            </a>
          </div>
        </div>
      </div>
    </motion.footer>
  );
}

export default Footer;
