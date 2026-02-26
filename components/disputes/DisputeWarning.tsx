"use client";

import * as React from "react";
import { AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Dispute Warning Props
 */
export interface DisputeWarningProps {
  /** Number of disputes/reports for this product */
  count: number;
  /** Product ID (for future dispute detail linking) */
  productId: string;
  /** Store ID (for future dispute detail linking) */
  storeId: string;
  /** Custom className */
  className?: string;
  /** Callback when badge is clicked */
  onClick?: () => void;
  /** Variant: "badge" (compact) or "alert" (prominent) */
  variant?: "badge" | "alert";
}

/**
 * DisputeWarning - Shows alert for disputed products/prices
 *
 * Usage:
 * ```tsx
 * <DisputeWarning count={3} productId="abc123" storeId="store456" />
 * ```
 *
 * Displays:
 * - Red badge with warning icon
 * - Dispute count
 * - Tooltip on hover
 * - Optional click handler for dispute details modal/navigation
 *
 * Features:
 * - Badge variant: compact, inline display
 * - Alert variant: prominent display with more detail
 * - Accessible with title/aria-label
 * - No external dependencies beyond lucide-react
 *
 * Future: Link to dispute detail modal/list
 */
export function DisputeWarning({
  count,
  productId,
  storeId,
  className,
  onClick,
  variant = "badge",
}: DisputeWarningProps) {
  if (count === 0) return null;

  if (variant === "alert") {
    return (
      <div
        className={cn(
          "flex items-start gap-3 p-3 sm:p-4 rounded-lg border border-red-200 bg-red-50",
          className
        )}
        role="alert"
      >
        <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-red-900">
            ⚠️ Disputed ({count} report{count === 1 ? "" : "s"})
          </h3>
          <p className="text-xs text-red-700 mt-1">
            {count === 1
              ? "This price has been disputed by another user."
              : `This price has ${count} dispute reports from community members.`}{" "}
            {onClick && (
              <button
                onClick={onClick}
                className="font-semibold underline hover:no-underline"
                aria-label={`View ${count} disputes`}
              >
                View disputes
              </button>
            )}
          </p>
        </div>
      </div>
    );
  }

  // Badge variant (default)
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full",
        "bg-red-100 text-red-700 text-xs font-semibold",
        "border border-red-200",
        "hover:bg-red-200 transition-colors",
        "cursor-pointer",
        className
      )}
      title={`${count} dispute report${count === 1 ? "" : "s"}`}
      aria-label={`This price has ${count} dispute report${count === 1 ? "" : "s"}`}
    >
      <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
      <span className="leading-none">
        ⚠️ Disputed ({count})
      </span>
    </button>
  );
}


