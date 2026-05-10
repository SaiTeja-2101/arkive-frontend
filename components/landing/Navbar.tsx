"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";

const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
  { label: "Blog", href: "#blog" },
] as const;

const EASE = [0.25, 0.1, 0.25, 1] as const;

function Wordmark() {
  return (
    <span className="font-heading text-[17px] font-semibold tracking-tight text-heading">
      Ark
      <span className="relative inline-block">
        <span className="relative z-10">i</span>
        <span
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-[5px] h-[5px] w-[5px] -translate-x-1/2 rounded-full bg-accent"
        />
      </span>
      ve
    </span>
  );
}

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const reduceMotion = useReducedMotion();

  // Frosted state after 60px scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 60);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // ESC closes drawer + lock body scroll while open
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileOpen]);

  const closeDrawer = () => setMobileOpen(false);

  return (
    <motion.header
      initial={reduceMotion ? false : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}
      className={cn(
        "fixed inset-x-0 top-0 z-50 transition-[background-color,backdrop-filter,border-color] duration-300 ease-out",
        scrolled
          ? "border-b border-line bg-bg/70 backdrop-blur-xl backdrop-saturate-150"
          : "border-b border-transparent bg-transparent",
      )}
    >
      <nav
        aria-label="Primary"
        className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-6 md:px-8 lg:h-[72px]"
      >
        {/* Left — Logo */}
        <Link
          href="/"
          aria-label="Arkive — home"
          className="group inline-flex items-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
        >
          <Wordmark />
        </Link>

        {/* Center — Nav links (desktop) */}
        <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-8 md:flex">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="group relative inline-flex h-8 items-center font-body text-[14px] text-muted outline-none transition-colors duration-200 hover:text-heading focus-visible:text-heading"
            >
              {link.label}
              <span
                aria-hidden
                className="absolute -bottom-0.5 left-0 h-px w-0 bg-accent transition-[width] duration-300 ease-out group-hover:w-full group-focus-visible:w-full"
              />
            </a>
          ))}
        </div>

        {/* Right — Auth cluster */}
        <div className="flex items-center gap-1.5">
          <motion.a
            href="#sign-in"
            whileHover={reduceMotion ? undefined : { scale: 1.02 }}
            whileTap={reduceMotion ? undefined : { scale: 0.98 }}
            transition={{ duration: 0.15, ease: EASE }}
            className="hidden h-9 items-center rounded-full px-3.5 font-body text-[14px] text-muted outline-none transition-colors duration-200 hover:text-heading focus-visible:text-heading focus-visible:ring-2 focus-visible:ring-accent/40 sm:inline-flex"
          >
            Sign in
          </motion.a>

          <motion.a
            href="#get-started"
            whileHover={reduceMotion ? undefined : { scale: 1.02 }}
            whileTap={reduceMotion ? undefined : { scale: 0.98 }}
            transition={{ duration: 0.15, ease: EASE }}
            className={cn(
              "hidden h-9 items-center rounded-full bg-accent px-4 font-body text-[14px] font-medium text-accent-on outline-none",
              "transition-colors duration-200 hover:bg-accent-hover",
              "focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
              "sm:inline-flex",
            )}
          >
            Get started free
          </motion.a>

          {/* Mobile hamburger */}
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            aria-controls="mobile-drawer"
            onClick={() => setMobileOpen((v) => !v)}
            className={cn(
              "inline-flex h-9 w-9 items-center justify-center rounded-full text-fg outline-none",
              "transition-colors duration-200 hover:bg-card",
              "focus-visible:ring-2 focus-visible:ring-accent/40",
              "sm:hidden",
            )}
          >
            <AnimatePresence initial={false} mode="wait">
              {mobileOpen ? (
                <motion.span
                  key="x"
                  initial={{ opacity: 0, rotate: -45 }}
                  animate={{ opacity: 1, rotate: 0 }}
                  exit={{ opacity: 0, rotate: 45 }}
                  transition={{ duration: 0.18, ease: EASE }}
                  className="grid place-items-center"
                >
                  <X size={18} strokeWidth={1.5} />
                </motion.span>
              ) : (
                <motion.span
                  key="menu"
                  initial={{ opacity: 0, rotate: 45 }}
                  animate={{ opacity: 1, rotate: 0 }}
                  exit={{ opacity: 0, rotate: -45 }}
                  transition={{ duration: 0.18, ease: EASE }}
                  className="grid place-items-center"
                >
                  <Menu size={18} strokeWidth={1.5} />
                </motion.span>
              )}
            </AnimatePresence>
          </button>
        </div>
      </nav>

      {/* Mobile drawer */}
      <AnimatePresence initial={false}>
        {mobileOpen && (
          <motion.div
            id="mobile-drawer"
            key="drawer"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="overflow-hidden border-t border-line bg-bg sm:hidden"
          >
            <div className="flex flex-col gap-1 px-6 py-4">
              {NAV_LINKS.map((link, i) => (
                <motion.a
                  key={link.href}
                  href={link.href}
                  onClick={closeDrawer}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: 0.3,
                    ease: EASE,
                    delay: 0.06 * i + 0.05,
                  }}
                  className="flex h-12 items-center font-body text-[15px] text-fg transition-colors duration-200 hover:text-heading"
                >
                  {link.label}
                </motion.a>
              ))}

              <div className="mt-3 flex flex-col gap-2 border-t border-line pt-4">
                <a
                  href="#sign-in"
                  onClick={closeDrawer}
                  className="flex h-11 items-center justify-center rounded-full border border-line font-body text-[14px] text-fg transition-colors duration-200 hover:border-line-strong"
                >
                  Sign in
                </a>
                <a
                  href="#get-started"
                  onClick={closeDrawer}
                  className="flex h-11 items-center justify-center rounded-full bg-accent font-body text-[14px] font-medium text-accent-on transition-colors duration-200 hover:bg-accent-hover"
                >
                  Get started free
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

export default Navbar;
