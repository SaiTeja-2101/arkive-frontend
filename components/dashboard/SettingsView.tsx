"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion, AnimatePresence } from "framer-motion";
import { useTheme } from "next-themes";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { deleteAccount, listFiles, purgeFile } from "@/lib/api";
import { useDashboard } from "./DashboardChrome";
import { formatBytes } from "./data";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* Section card — a labelled panel used throughout settings                    */
/* -------------------------------------------------------------------------- */
function Card({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-surface p-6">
      <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
        {eyebrow}
      </p>
      <h2 className="mt-1.5 font-heading text-[18px] font-semibold tracking-[-0.012em] text-heading">
        {title}
      </h2>
      {description && (
        <p className="mt-1 font-body text-[13.5px] leading-[1.55] text-fg">
          {description}
        </p>
      )}
      <div className="mt-5">{children}</div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Settings                                                                    */
/* -------------------------------------------------------------------------- */
export function SettingsView() {
  const d = useDashboard();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    void d.refetchStorage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="mx-auto w-full max-w-[760px]">
      <p className="font-mono text-[11.5px] uppercase tracking-[0.2em] text-muted">
        Settings
      </p>
      <h1 className="mt-2 font-heading text-[28px] font-bold tracking-[-0.025em] text-heading md:text-[34px]">
        Your space,{" "}
        <span className="font-serif font-normal italic text-accent">your rules.</span>
      </h1>

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE }}
        className="mt-8 flex flex-col gap-4"
      >
        <ProfileCard />
        <AppearanceCard />
        <StorageCard />
        <PlanCard />
        <AccountCard />
      </motion.div>
    </section>
  );
}

/* ------------------------------- Profile ---------------------------------- */
function ProfileCard() {
  const { user } = useDashboard();
  const initial = (user.name || user.email || "?").trim().charAt(0).toUpperCase();
  return (
    <Card eyebrow="Profile" title="Account" description="Synced from your Google sign-in.">
      <div className="flex items-center gap-4">
        <span className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-accent-subtle font-heading text-[20px] font-semibold text-accent">
          {initial}
          {user.avatarUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={user.avatarUrl}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          )}
        </span>
        <div className="min-w-0">
          <p className="truncate font-heading text-[16px] font-semibold tracking-[-0.01em] text-heading">
            {user.name}
          </p>
          <p className="truncate font-mono text-[13px] text-fg">{user.email}</p>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------ Appearance -------------------------------- */
function AppearanceCard() {
  const { resolvedTheme, theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const current = mounted ? theme ?? "system" : "system";
  const iconProps = {
    viewBox: "0 0 24 24",
    width: 15,
    height: 15,
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  const options = [
    {
      key: "light",
      label: "Light",
      icon: (
        <svg {...iconProps}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4 12H2M22 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M18.4 5.6l1.4-1.4M4.2 19.8l1.4-1.4" />
        </svg>
      ),
    },
    {
      key: "dark",
      label: "Dark",
      icon: (
        <svg {...iconProps}>
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
        </svg>
      ),
    },
    {
      key: "system",
      label: "System",
      icon: (
        <svg {...iconProps}>
          <rect x="3" y="4" width="18" height="12" rx="1.5" />
          <path d="M8 20h8M12 16v4" />
        </svg>
      ),
    },
  ] as const;

  return (
    <Card
      eyebrow="Appearance"
      title="Theme"
      description={
        mounted
          ? `Currently ${resolvedTheme === "dark" ? "dark" : "light"}.`
          : "Choose how Arkive looks."
      }
    >
      <div className="inline-flex rounded-full border border-line bg-card/60 p-1">
        {options.map((o) => {
          const active = current === o.key;
          return (
            <button
              key={o.key}
              type="button"
              onClick={() => setTheme(o.key)}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-full px-4 outline-none transition-colors duration-200",
                "font-body text-[13.5px] font-medium",
                active
                  ? "bg-surface text-heading shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                  : "text-muted hover:text-fg",
                "focus-visible:ring-2 focus-visible:ring-accent/40",
              )}
            >
              {o.icon}
              {o.label}
            </button>
          );
        })}
      </div>
    </Card>
  );
}

/* ------------------------------- Storage ---------------------------------- */
const KIND_TONE: Record<string, string> = {
  PDFs: "bg-accent",
  Images: "bg-accent/70",
  Audio: "bg-accent/55",
  Video: "bg-accent/40",
  Documents: "bg-accent/30",
  Other: "bg-fg/25",
};

function StorageCard() {
  const { storage } = useDashboard();
  const pct = storage
    ? Math.min(100, (storage.usedBytes / storage.quotaBytes) * 100)
    : 0;
  const sortedKinds = useMemo(
    () => (storage?.byKind ?? []).slice().sort((a, b) => b.bytes - a.bytes),
    [storage],
  );

  return (
    <Card
      eyebrow="Storage"
      title="Usage"
      description={
        storage
          ? `${formatBytes(storage.usedBytes)} of ${formatBytes(storage.quotaBytes)} used · ${storage.fileCount} file${storage.fileCount === 1 ? "" : "s"}`
          : "Loading…"
      }
    >
      {/* Stacked usage bar */}
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-card">
        {storage &&
          sortedKinds.map((k) => (
            <span
              key={k.kind}
              title={`${k.kind} · ${formatBytes(k.bytes)}`}
              className={cn("h-full", KIND_TONE[k.kind] ?? "bg-fg/25")}
              style={{ width: `${(k.bytes / storage.quotaBytes) * 100}%` }}
            />
          ))}
      </div>
      <p className="mt-2 font-mono text-[12px] text-fg">
        <span className="font-medium text-heading">{(100 - pct).toFixed(0)}% free</span>
        <span className="text-muted">
          {" · "}
          {storage ? formatBytes(storage.quotaBytes - storage.usedBytes) : "—"} available
        </span>
      </p>

      {/* Breakdown */}
      {sortedKinds.length > 0 && (
        <ul className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {sortedKinds.map((k) => (
            <li key={k.kind} className="flex items-center gap-2.5">
              <span aria-hidden className={cn("h-2.5 w-2.5 shrink-0 rounded-[3px]", KIND_TONE[k.kind] ?? "bg-fg/25")} />
              <span className="flex-1 font-body text-[13.5px] text-heading">{k.kind}</span>
              <span className="font-mono text-[12.5px] tabular-nums text-fg">
                {formatBytes(k.bytes)}
              </span>
              <span className="font-mono text-[11.5px] tabular-nums text-muted">
                {k.count}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/* -------------------------------- Plan ------------------------------------ */
function PlanCard() {
  const [showSoon, setShowSoon] = useState(false);
  return (
    <Card
      eyebrow="Plan"
      title="Plan & billing"
      description="You're on the free plan. Upgrade for more room and higher limits."
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Free — current */}
        <div className="relative rounded-xl border border-accent-border bg-accent-subtle/25 p-4">
          <span className="absolute right-3 top-3 rounded-full bg-accent px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-accent-on">
            Current
          </span>
          <p className="font-heading text-[16px] font-semibold text-heading">Free</p>
          <p className="mt-1 font-heading text-[24px] font-bold tracking-[-0.02em] text-heading">
            $0<span className="text-[13px] font-normal text-muted"> /mo</span>
          </p>
          <ul className="mt-3 flex flex-col gap-1.5 font-body text-[13px] text-fg">
            <PlanFeature>5 GB storage</PlanFeature>
            <PlanFeature>Semantic search & Atlas chat</PlanFeature>
            <PlanFeature>Auto-grouping & folders</PlanFeature>
          </ul>
        </div>

        {/* Pro */}
        <div className="rounded-xl border border-line bg-card/40 p-4">
          <p className="font-heading text-[16px] font-semibold text-heading">Pro</p>
          <p className="mt-1 font-heading text-[24px] font-bold tracking-[-0.02em] text-heading">
            $8<span className="text-[13px] font-normal text-muted"> /mo</span>
          </p>
          <ul className="mt-3 flex flex-col gap-1.5 font-body text-[13px] text-fg">
            <PlanFeature>200 GB storage</PlanFeature>
            <PlanFeature>Faster transcription & priority indexing</PlanFeature>
            <PlanFeature>Folder sharing & version history</PlanFeature>
          </ul>
          <button
            type="button"
            onClick={() => setShowSoon(true)}
            className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-full bg-accent font-body text-[14px] font-semibold text-accent-on outline-none transition-colors hover:bg-accent-hover focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            Upgrade to Pro
          </button>
          {showSoon && (
            <p className="mt-2 text-center font-body text-[12.5px] text-muted">
              Billing isn&apos;t live in this demo yet —{" "}
              <span className="font-serif italic text-accent">coming soon.</span>
            </p>
          )}
        </div>
      </div>
    </Card>
  );
}

function PlanFeature({ children }: { children: ReactNode }) {
  return (
    <li className="flex items-start gap-2">
      <svg aria-hidden viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0 text-accent">
        <path d="M5 12l5 5 9-11" />
      </svg>
      <span>{children}</span>
    </li>
  );
}

/* ------------------------------- Account ---------------------------------- */
function AccountCard() {
  const router = useRouter();
  const { refetchStorage } = useDashboard();
  const [signingOut, setSigningOut] = useState(false);
  const [emptying, setEmptying] = useState<"idle" | "confirm" | "busy">("idle");
  const [deleteOpen, setDeleteOpen] = useState(false);

  const signOut = async () => {
    setSigningOut(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  const emptyTrash = async () => {
    setEmptying("busy");
    try {
      const trashed = await listFiles({ deleted: true });
      for (const f of trashed) {
        try {
          await purgeFile(f.id);
        } catch (e) {
          console.error("purge failed", e);
        }
      }
      void refetchStorage();
    } finally {
      setEmptying("idle");
    }
  };

  return (
    <>
      <Card eyebrow="Account" title="Session & data">
        <div className="flex flex-col divide-y divide-line/70">
          {/* Sign out */}
          <Row
            label="Sign out"
            note="End your session on this device."
            action={
              <button
                type="button"
                onClick={() => void signOut()}
                disabled={signingOut}
                className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 font-body text-[13.5px] font-medium text-heading outline-none transition-colors hover:border-line-strong hover:bg-card disabled:opacity-50"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            }
          />
          {/* Empty trash */}
          <Row
            label="Empty trash"
            note="Permanently remove all files in Trash."
            action={
              emptying === "confirm" ? (
                <span className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => void emptyTrash()}
                    className="inline-flex h-9 items-center rounded-full border border-line bg-card px-3.5 font-body text-[13.5px] font-medium text-heading outline-none hover:border-line-strong"
                  >
                    Yes, empty
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmptying("idle")}
                    className="inline-flex h-9 items-center rounded-full px-3 font-body text-[13.5px] text-muted outline-none hover:text-heading"
                  >
                    Cancel
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setEmptying("confirm")}
                  disabled={emptying === "busy"}
                  className="inline-flex h-9 items-center rounded-full border border-line bg-surface px-4 font-body text-[13.5px] font-medium text-heading outline-none transition-colors hover:border-line-strong hover:bg-card disabled:opacity-50"
                >
                  {emptying === "busy" ? "Emptying…" : "Empty trash"}
                </button>
              )
            }
          />
        </div>
      </Card>

      {/* Danger zone */}
      <section className="rounded-2xl border border-line bg-surface p-6">
        <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
          Danger zone
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-heading text-[16px] font-semibold tracking-[-0.012em] text-heading">
              Delete account
            </h2>
            <p className="mt-1 max-w-[440px] font-body text-[13px] leading-[1.55] text-fg">
              Permanently erase your account, every file, collection, and chat. This
              cannot be undone.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex h-10 shrink-0 items-center rounded-full border border-accent-border bg-accent-subtle/30 px-4 font-body text-[13.5px] font-semibold text-accent outline-none transition-colors hover:bg-accent-subtle focus-visible:ring-2 focus-visible:ring-accent/40"
          >
            Delete account
          </button>
        </div>
      </section>

      <DeleteAccountDialog open={deleteOpen} onClose={() => setDeleteOpen(false)} />
    </>
  );
}

function Row({
  label,
  note,
  action,
}: {
  label: string;
  note: string;
  action: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0">
      <div className="min-w-0">
        <p className="font-body text-[14px] font-medium text-heading">{label}</p>
        <p className="mt-0.5 font-body text-[12.5px] text-fg">{note}</p>
      </div>
      {action}
    </div>
  );
}

/* ------------------------- Delete-account dialog --------------------------- */
function DeleteAccountDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const [confirmText, setConfirmText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      const t = window.setTimeout(() => {
        setConfirmText("");
        setError(null);
      }, 220);
      return () => window.clearTimeout(t);
    }
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const confirmed = confirmText.trim().toUpperCase() === "DELETE";

  const handleDelete = async () => {
    if (!confirmed) return;
    setBusy(true);
    setError(null);
    try {
      await deleteAccount();
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/");
      router.refresh();
    } catch (e) {
      console.error("delete account failed", e);
      setError("Couldn't delete the account. Please try again.");
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[80]">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE }}
            onClick={onClose}
            className="absolute inset-0 bg-bg/70 backdrop-blur-md"
          />
          <div className="absolute inset-0 grid place-items-center px-4">
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Delete account"
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.99 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="w-[92%] max-w-[440px] overflow-hidden rounded-2xl border border-line bg-surface shadow-[0_28px_60px_-22px_rgba(0,0,0,0.6)]"
            >
              <div className="px-6 pt-6">
                <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
                  Delete account
                </p>
                <h2 className="mt-2 font-heading text-[20px] font-semibold tracking-[-0.018em] text-heading">
                  This can&apos;t be undone
                </h2>
                <p className="mt-1.5 font-body text-[13.5px] leading-[1.55] text-fg">
                  Everything — files, collections, chats, and your account — will be
                  permanently erased. Type{" "}
                  <span className="font-mono font-medium text-heading">DELETE</span> to
                  confirm.
                </p>
                <input
                  autoFocus
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="DELETE"
                  className="mt-4 h-11 w-full rounded-lg border border-line bg-card/60 px-3.5 font-mono text-[15px] tracking-[0.1em] text-heading outline-none focus:border-accent-border"
                />
                {error && (
                  <p className="mt-2 font-body text-[12.5px] text-accent">{error}</p>
                )}
              </div>
              <div className="mt-6 flex items-center justify-end gap-1.5 border-t border-line/80 bg-bg/60 px-5 py-3.5">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={busy}
                  className="inline-flex h-9 items-center rounded-full px-3.5 font-body text-[13.5px] font-medium text-muted outline-none hover:text-heading disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!confirmed || busy}
                  onClick={() => void handleDelete()}
                  className="inline-flex h-9 items-center rounded-full bg-accent px-4 font-body text-[13.5px] font-semibold text-accent-on outline-none transition-colors hover:bg-accent-hover disabled:opacity-50"
                >
                  {busy ? "Deleting…" : "Delete forever"}
                </button>
              </div>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

export default SettingsView;
