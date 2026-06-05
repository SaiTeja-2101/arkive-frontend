"use client";

import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Spinner — a smooth circular loader.                                         */
/*                                                                             */
/* A faint full ring with a brighter sage arc that spins. Honours              */
/* prefers-reduced-motion: the arc stays static (no rotation) when reduced.    */
/* `currentColor` drives the arc, so colour it via a text-* class on a parent. */
/* -------------------------------------------------------------------------- */
export function Spinner({
  size = 22,
  strokeWidth = 2.25,
  className,
}: {
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn("inline-block text-accent", className)}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 24 24"
        width={size}
        height={size}
        fill="none"
        className={reduceMotion ? undefined : "animate-spin [animation-duration:0.8s]"}
        aria-hidden
      >
        {/* track */}
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className="opacity-20"
        />
        {/* arc — ~25% of the circumference */}
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={2 * Math.PI * 9}
          strokeDashoffset={2 * Math.PI * 9 * 0.75}
        />
      </svg>
    </span>
  );
}

/* -------------------------------------------------------------------------- */
/* LoadingState — centered spinner with an optional label, for full-view loads */
/* -------------------------------------------------------------------------- */
export function LoadingState({
  label = "Loading",
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex min-h-[40vh] flex-col items-center justify-center gap-4",
        className,
      )}
    >
      <Spinner size={26} />
      <span className="font-mono text-[11.5px] uppercase tracking-[0.18em] text-muted">
        {label}
      </span>
    </div>
  );
}

export default Spinner;
