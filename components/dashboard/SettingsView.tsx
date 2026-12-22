"use client";

import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { CircleUserRound, Palette, HardDrive, CreditCard, Settings2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion, AnimatePresence } from "framer-motion";
import { useTheme } from "next-themes";
import { LibraryHeading } from "./LibraryHeading";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { deleteAccount, listFiles, purgeFile } from "@/lib/api";
import { useDashboard } from "./DashboardChrome";
import { formatBytes } from "./data";

const subscribeToNothing = () => () => {};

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
    <section id={eyebrow.toLowerCase()} className="workspace-panel scroll-mt-20 p-4 sm:p-6">
      <h2 className="workspace-section-title">{title}</h2>
      {description && (
        <p className="mt-1 text-muted">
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
const sections = [
  ["Profile", CircleUserRound], ["Appearance", Palette], ["Storage", HardDrive],
  ["Plan", CreditCard], ["Account", Settings2],
] as const;

export function SettingsView() {
  const d = useDashboard();
  const [current, setCurrent] = useState("profile");
  useEffect(() => {
    const targets = sections.map(([label]) => document.getElementById(label.toLowerCase()));
    function update() {
      const visible = targets.filter(section => section && section.getBoundingClientRect().top <= 112);
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      setCurrent(atEnd ? "account" : visible.at(-1)?.id ?? "profile");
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
    void d.refetchStorage();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="w-full">
      <div className="mb-6"><LibraryHeading title="Settings" /></div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-[180px_minmax(0,1fr)]">
        <nav aria-label="Settings sections" className="settings-nav workspace-panel flex min-w-0 flex-wrap gap-1 p-1.5 lg:sticky lg:top-20 lg:self-start lg:flex-col">
          {sections.map(([label, Icon]) => (
            <a key={label} href={"#" + label.toLowerCase()}
              aria-current={current === label.toLowerCase() ? "location" : undefined}
              className="workspace-button workspace-quiet"><Icon size={15} aria-hidden />{label}</a>
          ))}
        </nav>
        <div className="flex min-w-0 flex-col gap-4">
          <ProfileCard />
          <AppearanceCard />
          <StorageCard />
          <PlanCard />
          <AccountCard />
        </div>
      </div>
    </section>
  );
}

/* ------------------------------- Profile ---------------------------------- */
function ProfileCard() {
  const { user } = useDashboard();
  const initial = (user.name || user.email || "?").trim().charAt(0).toUpperCase();
  return (
    <Card eyebrow="Profile" title="Profile" description="Synced from your Google sign-in.">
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
          <p className="workspace-meta wrap-anywhere">{user.email}</p>
        </div>
      </div>
    </Card>
  );
}

/* ------------------------------ Appearance -------------------------------- */
function AppearanceCard() {
  const { resolvedTheme, theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribeToNothing, () => true, () => false);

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
      title="Appearance"
      description={
        mounted
          ? `Currently ${resolvedTheme === "dark" ? "dark" : "light"}.`
          : "Choose how Arkive looks."
      }
    >
      <div className="settings-themes">
        {options.map((o) => {
          const active = current === o.key;
          return (
            <button
              key={o.key}
              type="button"
              onClick={() => setTheme(o.key)}
              aria-pressed={active}
              className="settings-choice"
            >
              <span aria-hidden="true" className="theme-sample" data-theme-preview={o.key}>
                <span /><span />
              </span>
              <span className="inline-flex items-center gap-1.5">{o.icon}{o.label}</span>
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
      title="Storage usage"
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
      <p className="workspace-meta mt-2">
        <span className="font-medium text-heading">{storage ? pct > 0 && pct < 0.1 ? "Over 99.9% free" : (100 - pct).toFixed(1) + "% free" : "Checking usage"}</span>
        <span className="text-muted">
          {" · "}
          {storage ? formatBytes(Math.max(0, storage.quotaBytes - storage.usedBytes)) : "—"} available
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
  const { storage } = useDashboard();
  return (
    <Card
      eyebrow="Plan"
      title="Plan & billing"
      description="Your current plan and storage allowance."
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Free — current */}
        <div className="relative rounded-lg border border-line bg-bg p-4">
          <span className="workspace-meta absolute right-3 top-3 rounded border border-line bg-card px-2 py-0.5">
            Current
          </span>
          <p className="font-heading text-[16px] font-semibold text-heading">Free</p>
          <p className="mt-1 font-heading text-[24px] font-bold tracking-[-0.02em] text-heading">
            $0<span className="text-[13px] font-normal text-muted"> /mo</span>
          </p>
          <ul className="mt-3 flex flex-col gap-1.5 font-body text-[13px] text-fg">
            <PlanFeature>{storage ? formatBytes(storage.quotaBytes) : 'Included'} storage</PlanFeature>
            <PlanFeature>Semantic search & Atlas chat</PlanFeature>
            <PlanFeature>Auto-grouping & folders</PlanFeature>
          </ul>
        </div>

        {/* Pro */}
        <div className="rounded-lg border border-line bg-bg p-4">
          <p className="font-heading text-[16px] font-semibold text-heading">Pro</p>
          <p className="mt-1 font-heading text-[24px] font-bold tracking-[-0.02em] text-heading">
            $8<span className="text-[13px] font-normal text-muted"> /mo</span>
          </p>
          <ul className="mt-3 flex flex-col gap-1.5 font-body text-[13px] text-fg">
            <PlanFeature>200 GB storage</PlanFeature>
            <PlanFeature>Faster transcription & priority indexing</PlanFeature>
            <PlanFeature>Folder sharing & version history</PlanFeature>
          </ul>
          <p className="workspace-meta mt-4">Upgrades aren’t available yet.</p>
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
      <Card eyebrow="Account" title="Account">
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
                className="workspace-button"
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
                    className="workspace-button"
                  >
                    Yes, empty
                  </button>
                  <button
                    type="button"
                    onClick={() => setEmptying("idle")}
                    className="workspace-button workspace-quiet"
                  >
                    Cancel
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setEmptying("confirm")}
                  disabled={emptying === "busy"}
                  className="workspace-button"
                >
                  {emptying === "busy" ? "Emptying…" : "Empty trash"}
                </button>
              )
            }
          />
        </div>
      </Card>

      {/* Danger zone */}
      <section id="delete-account" className="workspace-panel scroll-mt-20 p-4 sm:p-6">
        <p className="text-sm font-semibold text-[var(--workspace-danger)]">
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
            className="workspace-button workspace-danger"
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
              className="w-[92%] max-w-[440px] overflow-hidden rounded-lg border border-line bg-surface shadow-[0_28px_60px_-22px_rgba(0,0,0,0.6)]"
            >
              <div className="px-6 pt-6">
                <p className="text-sm font-semibold text-[var(--workspace-danger)]">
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
                  className="workspace-text-input mt-4 w-full"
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
                  className="workspace-button workspace-quiet"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!confirmed || busy}
                  onClick={() => void handleDelete()}
                  className="workspace-button workspace-danger"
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
