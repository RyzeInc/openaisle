"use client";

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { Check, ArrowLeftRight, Scale, AlertTriangle, X } from "lucide-react";

const matchBadgeVariants = cva(
  "inline-flex items-center gap-1 rounded text-[10px] font-medium",
  {
    variants: {
      match: {
        exact: "bg-emerald-100 text-emerald-700",
        equivalent: "bg-blue-100 text-blue-700",
        "different-size": "bg-amber-100 text-amber-700",
        substitute: "bg-purple-100 text-purple-700",
        missing: "bg-rose-100 text-rose-700",
      },
      size: {
        sm: "px-1 py-0.5 text-[9px]",
        default: "px-1.5 py-0.5",
      },
    },
    defaultVariants: {
      match: "exact",
      size: "default",
    },
  }
);

export type MatchType = "exact" | "equivalent" | "different-size" | "substitute" | "missing";

export interface MatchBadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof matchBadgeVariants> {
  /** Type of match between basket intent and store resolution */
  match: MatchType;
  /** Optional explanation for the match (shown in tooltip) */
  explanation?: string;
  /** Whether to show the icon */
  showIcon?: boolean;
}

const matchConfig: Record<MatchType, { icon: React.ElementType; label: string }> = {
  exact: { icon: Check, label: "Exact" },
  equivalent: { icon: ArrowLeftRight, label: "Equivalent" },
  "different-size": { icon: Scale, label: "Size changed" },
  substitute: { icon: AlertTriangle, label: "Substitute" },
  missing: { icon: X, label: "Missing" },
};

/**
 * MatchBadge - Shows how an item was resolved when switching stores
 * Used in basket to indicate: exact, equivalent, different size, substitute, or missing
 * Makes store switching transparent and trustworthy
 */
export function MatchBadge({
  match,
  explanation,
  showIcon = true,
  size,
  className,
  ...props
}: MatchBadgeProps) {
  const config = matchConfig[match];
  const Icon = config.icon;

  return (
    <span
      className={cn(matchBadgeVariants({ match, size }), className)}
      title={explanation}
      {...props}
    >
      {showIcon && <Icon className="size-2.5 shrink-0" />}
      <span>{config.label}</span>
    </span>
  );
}
