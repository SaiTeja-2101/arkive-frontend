"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTheme } from "next-themes";
import { ArrowRight, ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";
import { signInWithGoogle, useAuthStatus, type AuthStatus } from "@/lib/use-auth-status";
import styles from "./coast.module.css";

const Session = createContext<AuthStatus>("loading");

export function SessionProvider({ children }: { children: ReactNode }) {
  const { status } = useAuthStatus();
  return <Session.Provider value={status}>{children}</Session.Provider>;
}

export function AccountAction({ compact = false }: { compact?: boolean }) {
  const status = useContext(Session);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const Arrow = compact ? ArrowUpRight : ArrowRight;
  const button = compact ? styles.signIn : styles.primary;

  async function enter() {
    setFailed(false);
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (status === "in") {
    return <Link className={button} href="/dashboard">Open Arkive <Arrow size={17} /></Link>;
  }
  return (
    <div className={styles.account}>
      <button type="button" className={button} disabled={status === "loading" || busy}
        aria-busy={busy} onClick={enter}>
        {compact ? "Sign in" : "Get started free"} <Arrow size={17} />
      </button>
      {failed && <span role="alert">Google sign-in failed. Try again.</span>}
    </div>
  );
}

export function Wordmark() {
  return (
    <a className={styles.logo} href="#top" aria-label="Arkive home">
      <svg viewBox="0 0 28 28" width="29" height="29" fill="currentColor" aria-hidden="true">
        <path d="m1 24 10.4-21H17L6.7 24Zm8.6 0 4.7-9.5L19 24Z" />
        <path d="m15.7 11.7 2.8-5.6L27 24h-5.6Z" opacity=".75" />
      </svg>
      Arkive
    </a>
  );
}

export function SignInNotice() {
  const params = useSearchParams();
  if (params.get("auth_error") !== "1") return null;
  return <p role="alert" className={styles.authError}>Google sign-in didn’t finish. Please try signing in again.</p>;
}

const links = [
  { id: "demo", label: "Product tour" },
  { id: "features", label: "Features" },
  { id: "faq", label: "FAQ" },
  { id: "pricing", label: "Pricing" },
];

export function LandingHeader() {
  const { resolvedTheme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("");
  const [compact, setCompact] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const sections = links.map(link => document.getElementById(link.id));
    function update() {
      const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const threshold = Math.min(240, window.innerHeight * .35);
      const current = sections.findLast(section => section && section.getBoundingClientRect().top <= threshold);
      setCompact(window.scrollY > 55);
      setActive(atBottom ? "pricing" : current?.id ?? "");
    }
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (!header.current?.contains(event.target as Node)) setOpen(false);
    }
    const desktop = window.matchMedia("(min-width: 761px)");
    const close = () => setOpen(false);
    desktop.addEventListener("change", close);
    document.addEventListener("pointerdown", dismiss);
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("pointerdown", dismiss);
    };
  }, [open]);

  return (
    <header ref={header} className={styles.header} data-compact={compact} data-open={open}
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onClick={event => {
        if ((event.target as Element).closest("a")) setOpen(false);
      }}
      onKeyDown={event => {
        if (event.key === "Escape" && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}>
      <Wordmark />
      <button type="button" className={styles.menu} aria-expanded={open} aria-controls="navigation"
        aria-label={open ? "Close menu" : "Open menu"} ref={toggle} onClick={() => setOpen(!open)}>
        {open ? <X size={21} /> : <Menu size={21} />}
      </button>
      <nav id="navigation" aria-label="Main">
        {links.map(({ id, label }) => (
          <a key={id} href={`#${id}`} aria-current={active === id ? "location" : undefined}>
            {label}<ArrowRight size={16} />
          </a>
        ))}
      </nav>
      <div className={styles.utilities}>
        <button type="button" className={styles.icon} aria-label="Toggle light and dark theme"
          onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}>
          <Sun size={19} /><Moon size={18} />
        </button>
        <AccountAction compact />
      </div>
    </header>
  );
}
