"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const confidencePillVariants = cva(
  "inline-flex items-center gap-1 rounded-full text-[10px] font-medium",
  {
    variants: {
      confidence: {
        high: "bg-emerald-100 text-emerald-700",
        medium: "bg-amber-100 text-amber-700",
        low: "bg-rose-100 text-rose-700",
        unknown: "bg-zinc-100 text-zinc-500",
      },
      size: {
        sm: "px-1.5 py-0.5",
        default: "px-2 py-0.5",
      },
    },
    defaultVariants: {
      confidence: "unknown",
      size: "default",
    },
  }
);

export type ConfidenceLevel = "high" | "medium" | "low" | "unknown";

export interface ConfidencePillProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof confidencePillVariants> {
  /** Timestamp of last observation */
  observedAt?: number;
  /** Override the calculated confidence level */
  confidence?: ConfidenceLevel;
  /** Number of observations (optional, for tooltip) */
  observationCount?: number;
}

/**
 * Calculate confidence level based on age of observation
 * High: < 24 hours
 * Medium: 1-7 days
 * Low: > 7 days
 */
function getConfidenceFromAge(observedAt?: number): ConfidenceLevel {
  if (!observedAt) return "unknown";
  
  const ageMs = Date.now() - observedAt;
  const ageHours = ageMs / (1000 * 60 * 60);
  const ageDays = ageHours / 24;

  if (ageHours < 24) return "high";
  if (ageDays < 7) return "medium";
  return "low";
}

/**
 * Format relative time in compact form
 * Returns: "2h", "3d", "2w", etc.
 */
function formatCompactTime(timestamp?: number): string {
  if (!timestamp) return "—";
  
  const delta = Date.now() - timestamp;
  const minutes = Math.round(delta / (1000 * 60));
  const hours = Math.round(delta / (1000 * 60 * 60));
  const days = Math.round(delta / (1000 * 60 * 60 * 24));
  const weeks = Math.round(days / 7);

  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  if (hours < 24) return `${hours}h`;
  if (days < 14) return `${days}d`;
  return `${weeks}w`;
}

/**
 * ConfidencePill - Shows freshness/reliability of price data
 * Displays confidence level + time since observation
 * Click/tap to show details (observation count, variance, etc.)
 */
export function ConfidencePill({
  observedAt,
  confidence: confidenceOverride,
  observationCount,
  size,
  className,
  ...props
}: ConfidencePillProps) {
  const confidence = confidenceOverride ?? getConfidenceFromAge(observedAt);
  const timeLabel = formatCompactTime(observedAt);

  const confidenceLabel = {
    high: "High",
    medium: "Med",
    low: "Low",
    unknown: "?",
  }[confidence];

  return (
    <span
      className={cn(confidencePillVariants({ confidence, size }), className)}
      title={
        observationCount
          ? `${observationCount} observation${observationCount === 1 ? "" : "s"}`
          : undefined
      }
      {...props}
    >
      <span>{confidenceLabel}</span>
      {!!observedAt && (
        <>
          <span className="opacity-75">•</span>
          <span>{timeLabel}</span>
        </>
      )}
    </span>
  );
}

export { getConfidenceFromAge, formatCompactTime };
