"use client";

import { useState } from "react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  type Variants,
} from "framer-motion";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

const EASE = [0.25, 0.1, 0.25, 1] as const;

type Plan = {
  id: "free" | "pro" | "team";
  name: string;
  tagline: string;
  monthly: number;
  annualMonthly: number;
  suffix: string; // " /mo" or " /user /mo"
  cta: string;
  highlighted?: boolean;
  features: string[];
};

const PLANS: Plan[] = [
  {
    id: "free",
    name: "Free",
    tagline: "For students just getting started.",
    monthly: 0,
    annualMonthly: 0,
    suffix: "/mo",
    cta: "Start for free",
    features: [
      "5 GB storage",
      "Semantic search",
      "AI auto-categorization",
      "Cross-file Q&A",
      "Community support",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "For everyday creators and researchers.",
    monthly: 8,
    annualMonthly: 6,
    suffix: "/mo",
    cta: "Upgrade to Pro",
    highlighted: true,
    features: [
      "200 GB storage",
      "Everything in Free",
      "Duplicate detection & cleanup",
      "Public share links",
      "Priority email support",
    ],
  },
  {
    id: "team",
    name: "Team",
    tagline: "For research groups and small teams.",
    monthly: 9,
    annualMonthly: 7,
    suffix: "/user /mo",
    cta: "Coming soon",
    features: [
      "1 TB per member",
      "Shared archives & permissions",
      "Audit logs",
      "SSO + SCIM",
      "Dedicated onboarding",
      "Everything in Pro",
    ],
  },
];

export function Pricing() {
  const [annual, setAnnual] = useState(false);
  const reduceMotion = useReducedMotion();

  return (
    <section id="pricing" className="relative">
      {/* Atmospheric bridge — a quiet sage wash at the bottom edge that
          leads naturally into the FinalCTA's glow. No visible seam. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[360px]"
        style={{
          backgroundImage:
            "radial-gradient(70% 100% at 50% 100%, color-mix(in oklab, var(--accent) 2.5%, transparent), transparent 72%)",
        }}
      />

      <div className="mx-auto max-w-[1280px] px-6 py-32 md:px-8 md:py-48">
        {/* Header */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-15%" }}
          transition={{ duration: 0.6, ease: EASE }}
          className="mx-auto max-w-[680px] text-center"
        >
          <span className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted">
            Pricing
          </span>
          <h2
            className={cn(
              "mt-6 font-heading font-semibold text-heading",
              "text-[32px] leading-[1.05] tracking-[-0.025em]",
              "md:text-[44px] md:tracking-[-0.03em]",
              "lg:text-[48px] lg:tracking-[-0.035em]",
            )}
          >
            Simple plans.{" "}
            <span className="font-serif font-normal italic text-accent">
              Honest pricing.
            </span>
          </h2>
          <p className="mx-auto mt-6 max-w-[520px] font-body text-[15.5px] font-light leading-[1.7] text-fg">
            Free for the first 5 GB. Upgrade when you outgrow it. Cancel any
            time - your files stay yours.
          </p>
        </motion.div>

        {/* Toggle */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-15%" }}
          transition={{ duration: 0.6, ease: EASE, delay: 0.1 }}
          className="mt-12 flex justify-center"
        >
          <BillingToggle annual={annual} onChange={setAnnual} />
        </motion.div>

        {/* Plans */}
        <div className="mt-16 grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5 lg:gap-6">
          {PLANS.map((plan, i) => (
            <PlanCard
              key={plan.id}
              plan={plan}
              annual={annual}
              index={i}
              reduceMotion={!!reduceMotion}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

/* -------------------------------------------------------------------------- */
/* Toggle                                                                      */
/* -------------------------------------------------------------------------- */
function BillingToggle({
  annual,
  onChange,
}: {
  annual: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div
      role="tablist"
      aria-label="Billing interval"
      className="inline-flex h-10 items-center rounded-full border border-line bg-card p-1"
    >
      <ToggleButton active={!annual} onClick={() => onChange(false)}>
        Monthly
      </ToggleButton>
      <ToggleButton active={annual} onClick={() => onChange(true)}>
        Annual
        <span
          className={cn(
            "ml-2 font-mono text-[10px] tracking-tight",
            annual ? "text-accent-on/70" : "text-accent",
          )}
        >
          −25%
        </span>
      </ToggleButton>
    </div>
  );
}

function ToggleButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "relative inline-flex h-8 items-center rounded-full px-4 outline-none",
        "font-body text-[13px] font-medium transition-colors duration-200",
        "focus-visible:ring-2 focus-visible:ring-accent/40",
        active ? "text-accent-on" : "text-fg hover:text-heading",
      )}
    >
      {active && (
        <motion.span
          layoutId="pricing-toggle"
          aria-hidden
          className="absolute inset-0 -z-0 rounded-full bg-accent"
          transition={{ type: "spring", stiffness: 380, damping: 32 }}
        />
      )}
      <span className="relative z-10 inline-flex items-center">{children}</span>
    </button>
  );
}

/* -------------------------------------------------------------------------- */
/* Plan card                                                                   */
/* -------------------------------------------------------------------------- */
function PlanCard({
  plan,
  annual,
  index,
  reduceMotion,
}: {
  plan: Plan;
  annual: boolean;
  index: number;
  reduceMotion: boolean;
}) {
  const variants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: 0.6,
        ease: EASE,
        delay: 0.15 + index * 0.08,
      },
    },
  };

  const price = annual ? plan.annualMonthly : plan.monthly;

  return (
    <motion.div
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, margin: "-10%" }}
      variants={variants}
      className={cn(
        "relative flex flex-col rounded-2xl border bg-surface p-8",
        plan.highlighted ? "border-accent-border" : "border-line",
      )}
    >
      {/* Most popular pill */}
      {plan.highlighted && (
        <div className="absolute -top-3 left-8">
          <span className="inline-flex items-center rounded-full border border-accent-border bg-accent-subtle px-2.5 py-1 font-mono text-[10.5px] uppercase tracking-[0.16em] text-accent">
            Most popular
          </span>
        </div>
      )}

      {/* Name + tagline */}
      <div>
        <h3 className="font-heading text-[20px] font-semibold tracking-tight text-heading">
          {plan.name}
        </h3>
        <p className="mt-1.5 font-body text-[13.5px] font-light leading-[1.55] text-muted">
          {plan.tagline}
        </p>
      </div>

      {/* Price block */}
      <div className="mt-7 flex items-end gap-2">
        <span className="font-heading text-[18px] font-medium leading-none text-muted">
          $
        </span>
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={`${plan.id}-${annual ? "y" : "m"}`}
            initial={reduceMotion ? false : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduceMotion ? undefined : { opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: EASE }}
            className="font-heading text-[48px] font-semibold leading-none tracking-[-0.03em] tabular-nums text-heading"
          >
            {price}
          </motion.span>
        </AnimatePresence>
        <span className="mb-1 font-mono text-[12px] text-muted">
          {plan.suffix}
        </span>
      </div>

      {/* Billing hint — always present so spacing stays stable */}
      <div className="mt-2">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p
            key={`hint-${plan.id}-${annual ? "y" : "m"}`}
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? undefined : { opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="font-mono text-[11px] text-muted"
          >
            {billingHint(plan, annual)}
          </motion.p>
        </AnimatePresence>
      </div>

      {/* CTA — Team is presentational ("Coming soon"), so it's non-interactive. */}
      {plan.id === "team" ? (
        <span
          className={cn(
            "mt-6 inline-flex h-10 cursor-default items-center justify-center rounded-full px-4",
            "border border-dashed border-line bg-transparent font-body text-[13.5px] font-medium text-muted",
          )}
        >
          {plan.cta}
        </span>
      ) : (
        <motion.a
          href="#get-started"
          whileHover={reduceMotion ? undefined : { scale: 1.01 }}
          whileTap={reduceMotion ? undefined : { scale: 0.99 }}
          transition={{ duration: 0.15, ease: EASE }}
          className={cn(
            "mt-6 inline-flex h-10 items-center justify-center rounded-full px-4 font-body text-[13.5px] font-medium outline-none",
            "transition-colors duration-200",
            "focus-visible:ring-2 focus-visible:ring-accent/40",
            plan.highlighted
              ? "bg-accent text-accent-on hover:bg-accent-hover"
              : "border border-line bg-transparent text-fg hover:border-line-strong hover:text-heading",
          )}
        >
          {plan.cta}
        </motion.a>
      )}

      {/* Divider */}
      <div className="my-8 h-px bg-line" />

      {/* Includes */}
      <span className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-muted">
        {plan.id === "free" ? "Includes" : `Everything in ${prevTier(plan.id)}, plus`}
      </span>

      <ul className="mt-4 flex flex-col gap-3">
        {plan.features.map((f) => (
          <li
            key={f}
            className="flex items-start gap-2.5 font-body text-[13.5px] font-light leading-[1.55] text-fg"
          >
            <span
              aria-hidden
              className={cn(
                "mt-[3px] grid h-3.5 w-3.5 shrink-0 place-items-center rounded-full",
                plan.highlighted
                  ? "bg-accent-subtle text-accent"
                  : "bg-card text-muted",
              )}
            >
              <Check size={9} strokeWidth={2.5} />
            </span>
            <span>{f}</span>
          </li>
        ))}
      </ul>
    </motion.div>
  );
}

function prevTier(id: Plan["id"]) {
  if (id === "pro") return "Free";
  if (id === "team") return "Pro";
  return "";
}

function billingHint(plan: Plan, annual: boolean) {
  const perUser = plan.suffix.includes("user");
  if (plan.monthly === 0 && plan.annualMonthly === 0) {
    return "free forever · no card required";
  }
  if (!annual) {
    return perUser ? "billed monthly · per user" : "billed monthly";
  }
  const yearly = plan.annualMonthly * 12;
  return perUser
    ? `billed annually · $${yearly} per user`
    : `billed annually · $${yearly}`;
}

export default Pricing;
