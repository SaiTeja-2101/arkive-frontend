"use client";

import { useMemo, useState, type ReactNode } from "react";
import { motion, useReducedMotion, type Variants } from "framer-motion";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import type {
  BackendCollectionSummary,
  BackendSuggestion,
  HydratedFile,
} from "@/lib/api";

const EASE = [0.25, 0.1, 0.25, 1] as const;

/* -------------------------------------------------------------------------- */
/* Quiet Intelligence — unified card feed for Phase 6 + Phase 7 signals.       */
/*                                                                             */
/* Card ordering, top-down:                                                    */
/*   1. duplicate    (Phase 7, highest-signal)                                 */
/*   2. stale        (Phase 7, secondary)                                      */
/*   3. grouped      (Phase 6 — top auto-collections by recency)               */
/*   4. mock         (filler so a brand-new account still has 3 rows)          */
/*                                                                             */
/* Each rendered card is an `AiCard` with a `kind` (drives the icon glyph),    */
/* `title`, `detail`, `action`, and an `onClick`.                              */
/* -------------------------------------------------------------------------- */

type CardKind = "duplicates" | "grouped" | "stale" | "summary";

type AiCard = {
  id: string;
  kind: CardKind;
  title: string;
  detail: string;
  action: string;
  onClick?: () => void;
};

function relativeGrew(iso: string | null): string {
  if (!iso) return "no recent activity";
  const diff = Date.now() - new Date(iso).getTime();
  const day = Math.floor(diff / 86_400_000);
  if (day <= 0) return "Added today";
  if (day === 1) return "Added yesterday";
  if (day < 7) return "Added this week";
  if (day < 30) return "Added this month";
  return "Added recently";
}

function staleBreakdown(files: HydratedFile[]): string {
  // "Mostly Notes (8) and Other (4)" — top 2 collections by count.
  const counts = new Map<string, number>();
  for (const f of files) {
    const key = f.collection?.name ?? "Uncategorised";
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  if (sorted.length === 0) return "across your archive";
  if (sorted.length === 1)
    return `Mostly ${sorted[0][0]} (${sorted[0][1]})`;
  return `Mostly ${sorted[0][0]} (${sorted[0][1]}) and ${sorted[1][0]} (${sorted[1][1]})`;
}

function SuggestionGlyph({ kind }: { kind: CardKind }) {
  const common = "h-[15px] w-[15px]";
  const props = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
  if (kind === "duplicates") {
    return (
      <svg viewBox="0 0 24 24" className={common} {...props}>
        <rect x="8" y="8" width="11" height="11" rx="1.5" />
        <rect x="4.5" y="4.5" width="11" height="11" rx="1.5" opacity={0.55} />
      </svg>
    );
  }
  if (kind === "grouped") {
    return (
      <svg viewBox="0 0 24 24" className={common} {...props}>
        <path d="M4 9.5h5l1.6-2H20a1 1 0 0 1 1 1V18a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V10.5a1 1 0 0 1 1-1z" />
        <path d="M9 13.5h6M9 16.5h4" opacity={0.6} />
      </svg>
    );
  }
  if (kind === "stale") {
    return (
      <svg viewBox="0 0 24 24" className={common} {...props}>
        <circle cx="12" cy="12" r="8.25" />
        <path d="M12 7.5V12l3 1.8" />
      </svg>
    );
  }
  return <Sparkles size={15} strokeWidth={1.5} />;
}

export function AISuggestions({
  collections,
  suggestions,
  onReviewDuplicate,
  onViewCollection,
}: {
  collections?: BackendCollectionSummary[];
  suggestions?: BackendSuggestion[];
  /** Called with the duplicate suggestion when its Review action is clicked. */
  onReviewDuplicate?: (suggestion: BackendSuggestion) => void;
  /** Open a collection's detail view (grouped-card "View" action). */
  onViewCollection?: (collectionId: string) => void;
}) {
  const reduceMotion = useReducedMotion();
  const [showAll, setShowAll] = useState(false);

  const cards = useMemo<AiCard[]>(() => {
    const out: AiCard[] = [];

    // 1. Real duplicates (highest signal).
    for (const s of suggestions ?? []) {
      if (s.kind !== "duplicate") continue;
      const a = s.payload.fileA?.name ?? "a file";
      const b = s.payload.fileB?.name ?? "another file";
      const pct = Math.round((s.payload.similarity ?? 0) * 100);
      out.push({
        id: `dup-${s.id}`,
        kind: "duplicates",
        title: "2 files look like the same content",
        detail: `${truncate(a, 26)} · ${truncate(b, 26)} · ${pct}% similar`,
        action: "Review",
        onClick: () => onReviewDuplicate?.(s),
      });
    }

    // 2. Stale (one card per active stale suggestion; usually ≤1).
    for (const s of suggestions ?? []) {
      if (s.kind !== "stale") continue;
      const count = s.payload.files.length;
      if (count === 0) continue;
      out.push({
        id: `stale-${s.id}`,
        kind: "stale",
        title: `${count} file${count === 1 ? " hasn't" : "s haven't"} been opened in ${s.payload.olderThanDays} days`,
        detail: staleBreakdown(s.payload.files),
        action: "Review",
        // Stale review surface is deferred; click is a quiet no-op for v1.
        onClick: undefined,
      });
    }

    // 3. Phase-6 collection-grouped cards as filler (top-2 by recency).
    const grouped = (collections ?? [])
      .filter((c) => c.kind === "auto" && c.fileCount > 0)
      .slice()
      .sort((a, b) => {
        const at = a.lastGrowAt ? new Date(a.lastGrowAt).getTime() : 0;
        const bt = b.lastGrowAt ? new Date(b.lastGrowAt).getTime() : 0;
        return bt - at;
      })
      .slice(0, 2);
    for (const c of grouped) {
      out.push({
        id: `grouped-${c.id}`,
        kind: "grouped",
        title: `AI grouped ${c.fileCount} file${c.fileCount === 1 ? "" : "s"} into ${c.name}`,
        detail: relativeGrew(c.lastGrowAt),
        action: "View",
        onClick: () => onViewCollection?.(c.id),
      });
    }

    return out;
  }, [collections, suggestions, onReviewDuplicate, onViewCollection]);

  // Show the four highest-signal cards by default; "all suggestions" expands.
  const visibleCards = showAll ? cards : cards.slice(0, 4);
  const canExpand = cards.length > 4;

  const wrapper: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: reduceMotion ? 0 : 0.08,
        delayChildren: reduceMotion ? 0 : 0.15,
      },
    },
  };

  const row: Variants = {
    hidden: { opacity: 0, y: 6 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE } },
  };

  return (
    <section className="mt-16">
      <div className="flex items-end justify-between">
        <div>
          <p className="font-mono text-[11.5px] uppercase tracking-[0.2em] text-muted">
            <span aria-hidden className="mr-2 text-accent">
              ✦
            </span>
            Quiet intelligence
          </p>
          <h2
            className={cn(
              "mt-2 font-heading font-semibold tracking-[-0.018em] text-heading",
              "text-[20px] md:text-[22px]",
            )}
          >
            What Arkive noticed today
          </h2>
        </div>
        {canExpand && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className={cn(
              "hidden font-body text-[13px] font-medium tracking-[-0.003em] text-muted outline-none sm:inline-flex",
              "transition-colors duration-200 hover:text-heading",
              "focus-visible:text-heading",
            )}
          >
            {showAll ? "show less" : "all suggestions"}
            <span aria-hidden className="ml-1 text-muted">
              {showAll ? "↑" : "→"}
            </span>
          </button>
        )}
      </div>

      {cards.length === 0 ? (
        <div className="mt-6 flex items-center gap-4 border-y border-line/70 px-1.5 py-8">
          <span
            aria-hidden
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-card text-muted"
          >
            <Sparkles size={15} strokeWidth={1.5} />
          </span>
          <div>
            <p className="font-body text-[15px] font-medium tracking-[-0.005em] text-heading">
              Nothing to review — your archive is tidy.
            </p>
            <p className="mt-1 font-mono text-[12.5px] tracking-tight text-muted">
              Arkive surfaces duplicates and stale files here as it notices them.
            </p>
          </div>
        </div>
      ) : (
        <motion.ul
          initial={reduceMotion ? false : "hidden"}
          animate="visible"
          variants={wrapper}
          className="mt-6 divide-y divide-line/70 border-y border-line/70"
        >
          {visibleCards.map((c) => (
            <motion.li key={c.id} variants={row}>
              <CardButton card={c} />
            </motion.li>
          ))}
        </motion.ul>
      )}
    </section>
  );
}

function CardButton({ card }: { card: AiCard }) {
  const interactive = Boolean(card.onClick);
  const inner: ReactNode = (
    <>
      <span
        aria-hidden
        className={cn(
          "grid h-8 w-8 shrink-0 place-items-center rounded-md border border-line bg-card",
          "text-muted transition-colors duration-200",
          interactive && "group-hover:text-accent group-hover:border-accent-border",
        )}
      >
        <SuggestionGlyph kind={card.kind} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-body text-[15px] font-medium tracking-[-0.005em] text-heading">
          {card.title}
        </span>
        <span className="mt-1 block truncate font-mono text-[12.5px] tracking-tight text-muted">
          {card.detail}
        </span>
      </span>
      <span
        className={cn(
          "shrink-0 font-body text-[13.5px] font-medium tracking-[-0.003em]",
          "text-muted transition-colors duration-200",
          interactive && "group-hover:text-accent",
        )}
      >
        {card.action}
        <span
          aria-hidden
          className="ml-1 inline-block transition-transform duration-200 group-hover:translate-x-0.5"
        >
          →
        </span>
      </span>
    </>
  );

  return (
    <button
      type="button"
      onClick={card.onClick}
      disabled={!interactive}
      className={cn(
        "group flex w-full items-center gap-4 px-1.5 py-4 text-left outline-none",
        "transition-colors duration-200",
        interactive
          ? "hover:bg-card/60 focus-visible:bg-card/60"
          : "cursor-default",
      )}
    >
      {inner}
    </button>
  );
}

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max - 1)}…`;
}

export default AISuggestions;
