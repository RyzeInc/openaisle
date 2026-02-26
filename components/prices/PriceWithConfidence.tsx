"use client";

import React from "react";
import { ConfidenceBadge, DisputeBadge } from "./ConfidenceBadge";
import { useConfidenceAndDisputes } from "@/lib/useConfidenceData";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PriceWithConfidenceProps {
  priceCents: number;
  productId?: string;
  storeId?: string;
  showBadges?: boolean;
  className?: string;
  badgeSize?: "sm" | "md";
}

/**
 * PriceWithConfidence component
 * 
 * Displays a price with confidence and dispute badges
 * Fetches confidence score and disputes for a product-store pair
 * 
 * If productId or storeId are not provided, only shows the price
 */
export function PriceWithConfidence({
  priceCents,
  productId,
  storeId,
  showBadges = true,
  className,
  badgeSize = "sm",
}: PriceWithConfidenceProps) {
  const { confidence, disputes, loading } = useConfidenceAndDisputes({
    productId,
    storeId,
    enabled: showBadges && !!(productId && storeId),
  });

  const priceDisplay = `$${(priceCents / 100).toFixed(2)}`;

  return (
    <div className={cn("inline-flex items-center gap-2", className)}>
      {/* Price */}
      <span className="font-semibold text-zinc-900 tabular-nums">
        {priceDisplay}
      </span>

      {/* Confidence and Disputes Badges */}
      {showBadges && productId && storeId && (
        <>
          {loading && !confidence ? (
            <div className="animate-spin">
              <Loader2 className="w-3 h-3 text-zinc-400" />
            </div>
          ) : confidence ? (
            <>
              <ConfidenceBadge
                confidence={confidence.confidence}
                reason={confidence.message}
                size={badgeSize}
              />
              {disputes && disputes.count > 0 && (
                <DisputeBadge count={disputes.count} size={badgeSize} />
              )}
            </>
          ) : null}
        </>
      )}
    </div>
  );
}

/**
 * SimplePriceDisplay component
 * 
 * Just the price without badges - useful for integration points
 * that don't have product/store context
 */
export function SimplePriceDisplay({
  priceCents,
  className,
}: {
  priceCents: number;
  className?: string;
}) {
  return (
    <span className={cn("font-semibold text-zinc-900 tabular-nums", className)}>
      ${(priceCents / 100).toFixed(2)}
    </span>
  );
}
