"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { useAuthStatus } from "@/lib/use-auth-status";

const NAV_LINKS = [
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
] as const;

const EASE = [0.25, 0.1, 0.25, 1] as const;

// Floating capsule material. Translucent surface + soft backdrop blur,
// faint inner highlight (reads in dark mode), layered ambient shadow.
const CAPSULE = cn(
  "rounded-[28px] border border-line bg-surface/65",
  "backdrop-blur-xl backdrop-saturate-150",
  "shadow-[0_1px_0_rgba(255,255,255,0.05)_inset,0_1px_2px_rgba(0,0,0,0.05),0_12px_32px_-14px_rgba(0,0,0,0.22),0_28px_64px_-28px_rgba(0,0,0,0.28)]",
);

// Restrained CTA — tactile but calm. Inner highlight + grounded shadow,
// no sage glow. Hover deepens depth without raising contrast.
const CTA_SHADOW =
  "shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,0_1px_2px_rgba(0,0,0,0.18),0_6px_16px_-6px_rgba(0,0,0,0.22)]";
const CTA_SHADOW_HOVER =
  "hover:shadow-[0_1px_0_rgba(255,255,255,0.18)_inset,0_2px_4px_rgba(0,0,0,0.22),0_12px_28px_-10px_rgba(0,0,0,0.28)]";

// Editorial wordmark — weight + opacity contrast between two zones.
// "Ark"  : semibold, full heading color → the visual anchor.
// "ive"  : light, ghosted to 60% heading → atmospheric tail.
// The accent dot sits exactly at the seam, replacing the lowercase i's
// tittle; that single chromatic mark is the brand. No icon, no monogram.
function Wordmark() {
  return (
    <span
      aria-hidden
      className="select-none font-heading text-[22px] leading-none"
      style={{ fontFeatureSettings: '"ss01", "ss02"' }}
    >
      <span className="font-black tracking-[-0.025em] text-heading">
        ARK
      </span>
      <span className="font-extralight tracking-[-0.012em] text-heading/50">
        IVE
      </span>
    </span>
  );
}

function NavLink({ label, href }: { label: string; href: string }) {
  return (
    <a
      href={href}
      className={cn(
        "group relative inline-flex h-10 items-center rounded-full px-4 outline-none",
        "font-body text-[15.5px] font-medium tracking-[-0.008em] text-fg/90",
        "transition-colors duration-300 ease-out hover:text-heading focus-visible:text-heading",
        "focus-visible:ring-2 focus-visible:ring-accent/40",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "absolute inset-0 rounded-full bg-fg/[0.05] opacity-0",
          "transition-opacity duration-300 ease-out",
          "group-hover:opacity-100 group-focus-visible:opacity-100",
        )}
      />
      <span className="relative">{label}</span>
    </a>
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
        "relative inline-flex h-10 w-10 items-center justify-center rounded-full outline-none",
        "border border-transparent text-muted",
        "transition-[background-color,border-color,color] duration-300 ease-out",
        "hover:border-line hover:bg-fg/[0.05] hover:text-heading",
        "focus-visible:ring-2 focus-visible:ring-accent/40",
      )}
    >
      <AnimatePresence initial={false} mode="wait">
        {mounted ? (
          <motion.span
            key={isDark ? "moon" : "sun"}
            initial={reduceMotion ? false : { opacity: 0, rotate: -28 }}
            animate={{ opacity: 1, rotate: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, rotate: 28 }}
            transition={{ duration: 0.24, ease: EASE }}
            className="grid place-items-center"
          >
            {isDark ? (
              <Moon size={20} strokeWidth={1.65} />
            ) : (
              <Sun size={20} strokeWidth={1.65} />
            )}
          </motion.span>
        ) : (
          <span className="h-[20px] w-[20px]" aria-hidden />
        )}
      </AnimatePresence>
    </button>
  );
}

/* Signed-in CTA — a premium pill that opens the app. Shows the user's avatar /
   initial so it reads as "your workspace", not a generic button. */
function OpenAppButton({
  name,
  avatarUrl,
  reduceMotion,
}: {
  name: string | null;
  avatarUrl: string | null;
  reduceMotion: boolean;
}) {
  const initial = (name?.trim()?.[0] ?? "A").toUpperCase();
  return (
    <motion.div
      whileHover={reduceMotion ? undefined : { y: -1 }}
      whileTap={reduceMotion ? undefined : { y: 0, scale: 0.985 }}
      transition={{ duration: 0.18, ease: EASE }}
      className="hidden sm:block"
    >
      <Link
        href="/dashboard"
        className={cn(
          "group inline-flex h-10 items-center gap-2 rounded-full bg-accent pl-1.5 pr-4 outline-none",
          "font-body text-[16px] font-medium tracking-[-0.005em] text-accent-on",
          CTA_SHADOW,
          CTA_SHADOW_HOVER,
          "transition-[background-color,box-shadow] duration-200 hover:bg-accent-hover",
          "focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
        )}
      >
        <span
          aria-hidden
          className="relative grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-full bg-accent-on/15 font-heading text-[12px] font-semibold text-accent-on"
        >
          {/* Initial sits underneath; a failed avatar hides the <img> to reveal it. */}
          {initial}
          {avatarUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={avatarUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          )}
        </span>
        Open Arkive
        <ArrowRight
          size={15}
          strokeWidth={2}
          className="transition-transform duration-300 ease-out group-hover:translate-x-0.5"
        />
      </Link>
    </motion.div>
  );
}

export function Navbar() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const auth = useAuthStatus();

  // Subtle material lift once the page begins to scroll.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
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

  const handleSignIn = async () => {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
      },
    });
  };

  return (
    <motion.header
      initial={reduceMotion ? false : { opacity: 0, y: -12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}
      className="fixed inset-x-0 top-0 z-50 px-4 pt-4 md:pt-5"
    >
      <div className="mx-auto max-w-[1320px]">
        <div
          className={cn(
            CAPSULE,
            "transition-[background-color,border-color] duration-500 ease-out",
            scrolled && "border-line-strong bg-surface/80",
          )}
        >
          <nav
            aria-label="Primary"
            className="relative flex h-[64px] items-center justify-between pl-5 pr-3 md:h-[76px] md:pl-7 md:pr-4"
          >
            {/* Left — Wordmark */}
            <Link
              href="/"
              aria-label="Arkive — home"
              className="group inline-flex items-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-accent/40 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            >
              <Wordmark />
            </Link>

            {/* Center — Nav links (desktop) */}
            <div className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-1 md:flex">
              {NAV_LINKS.map((link) => (
                <NavLink key={link.href} {...link} />
              ))}
            </div>

            {/* Right — Theme + Auth cluster */}
            <div className="flex items-center gap-1.5 md:gap-2">
              <div className="hidden sm:block">
                <ThemeToggle />
              </div>

              <span
                aria-hidden
                className="mx-0.5 hidden h-6 w-px bg-line sm:block"
              />

              {/* Auth cluster — signed-in users get a single "Open Arkive" CTA;
                  signed-out users get Sign in + Get started. A fixed-width
                  placeholder holds the slot while the session resolves. */}
              {auth.status === "loading" && (
                <span
                  aria-hidden
                  className="hidden h-10 w-[148px] animate-pulse rounded-full bg-fg/[0.06] sm:block"
                />
              )}

              {auth.status === "in" && (
                <OpenAppButton
                  name={auth.name}
                  avatarUrl={auth.avatarUrl}
                  reduceMotion={!!reduceMotion}
                />
              )}

              {auth.status === "out" && (
                <>
                  <motion.button
                    type="button"
                    onClick={handleSignIn}
                    whileHover={reduceMotion ? undefined : { y: -1 }}
                    transition={{ duration: 0.2, ease: EASE }}
                    className={cn(
                      "hidden h-10 items-center rounded-full px-4 outline-none sm:inline-flex",
                      "font-body text-[16px] font-medium tracking-[-0.005em] text-muted",
                      "transition-colors duration-200 hover:text-heading",
                      "focus-visible:ring-2 focus-visible:ring-accent/40",
                    )}
                  >
                    Sign in
                  </motion.button>

                  <motion.button
                    type="button"
                    onClick={handleSignIn}
                    whileHover={reduceMotion ? undefined : { y: -1 }}
                    whileTap={reduceMotion ? undefined : { y: 0, scale: 0.985 }}
                    transition={{ duration: 0.18, ease: EASE }}
                    className={cn(
                      "hidden h-10 items-center rounded-full bg-accent px-5 outline-none sm:inline-flex",
                      "font-body text-[16px] font-medium tracking-[-0.005em] text-accent-on",
                      CTA_SHADOW,
                      CTA_SHADOW_HOVER,
                      "transition-[background-color,box-shadow] duration-200 hover:bg-accent-hover",
                      "focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2 focus-visible:ring-offset-bg",
                    )}
                  >
                    Get started free
                  </motion.button>
                </>
              )}

              {/* Mobile cluster — theme + hamburger, same material language */}
              <div className="flex items-center gap-0.5 sm:hidden">
                <ThemeToggle />
                <button
                  type="button"
                  aria-label={mobileOpen ? "Close menu" : "Open menu"}
                  aria-expanded={mobileOpen}
                  aria-controls="mobile-drawer"
                  onClick={() => setMobileOpen((v) => !v)}
                  className={cn(
                    "inline-flex h-10 w-10 items-center justify-center rounded-full text-fg outline-none",
                    "border border-transparent transition-[background-color,border-color] duration-200",
                    "hover:border-line hover:bg-fg/[0.05]",
                    "focus-visible:ring-2 focus-visible:ring-accent/40",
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
                        <X size={20} strokeWidth={1.65} />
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
                        <Menu size={20} strokeWidth={1.65} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </button>
              </div>
            </div>
          </nav>

          {/* Mobile drawer — extends the capsule downward as one object */}
          <AnimatePresence initial={false}>
            {mobileOpen && (
              <motion.div
                id="mobile-drawer"
                key="drawer"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.32, ease: EASE }}
                className="overflow-hidden sm:hidden"
              >
                <div className="border-t border-line px-5 pb-5 pt-3">
                  <div className="flex flex-col">
                    {NAV_LINKS.map((link, i) => (
                      <motion.a
                        key={link.href}
                        href={link.href}
                        onClick={closeDrawer}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: 0.28,
                          ease: EASE,
                          delay: 0.05 * i + 0.04,
                        }}
                        className="flex h-12 items-center font-body text-[16px] font-medium tracking-[-0.008em] text-fg transition-colors duration-200 hover:text-heading"
                      >
                        {link.label}
                      </motion.a>
                    ))}
                  </div>

                  <div className="mt-3 flex flex-col gap-2 border-t border-line pt-4">
                    {auth.status === "in" ? (
                      <Link
                        href="/dashboard"
                        onClick={closeDrawer}
                        className={cn(
                          "flex h-12 items-center justify-center gap-2 rounded-full bg-accent outline-none",
                          "font-body text-[14.5px] font-medium text-accent-on",
                          CTA_SHADOW,
                          "transition-colors duration-200 hover:bg-accent-hover",
                          "focus-visible:ring-2 focus-visible:ring-accent/50",
                        )}
                      >
                        Open Arkive
                        <ArrowRight size={15} strokeWidth={2} />
                      </Link>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            closeDrawer();
                            handleSignIn();
                          }}
                          className={cn(
                            "flex h-12 items-center justify-center rounded-full border border-line outline-none",
                            "font-body text-[14.5px] font-medium text-fg",
                            "transition-colors duration-200 hover:border-line-strong hover:bg-fg/[0.04]",
                            "focus-visible:ring-2 focus-visible:ring-accent/40",
                          )}
                        >
                          Sign in
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            closeDrawer();
                            handleSignIn();
                          }}
                          className={cn(
                            "flex h-12 items-center justify-center rounded-full bg-accent outline-none",
                            "font-body text-[14.5px] font-medium text-accent-on",
                            CTA_SHADOW,
                            "transition-colors duration-200 hover:bg-accent-hover",
                            "focus-visible:ring-2 focus-visible:ring-accent/50",
                          )}
                        >
                          Get started free
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.header>
  );
}

export default Navbar;
