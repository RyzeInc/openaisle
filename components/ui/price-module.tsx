"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { PriceBasisChip } from "./price-basis-chip";
import { Clock } from "lucide-react";
import { formatUnitPrice, type PriceBasis } from "@/lib/priceBasisInference";
import type { Promotion } from "@/lib/deal";
import { DealLine } from "./deal-line";

interface PriceModuleProps {
  /** Main display price in cents */
  priceCents: number;
  /** Price basis (Each, Per lb, etc.) */
  priceBasis: PriceBasis;
  /** Unit price in cents (if available) */
  unitPriceCents?: number;
  /** Unit for unit price (e.g., "oz") */
  unitBasis?: string;
  /** Store name */
  storeName?: string;
  /** When the price was observed */
  observedAt?: number;
  /** Promotion text if applicable */
  promotionText?: string;
  /** Effective price with promotion */
  promotionEffectiveCents?: number;
  /** The deal's terms */
  promotion?: Promotion;
  /** Takes the deal off when it was read by mistake */
  onRemoveDeal?: () => void;
  /** Whether to allow editing the basis */
  onEditBasis?: () => void;
  /** Whether to show as editable */
  editable?: boolean;
  /** Optional price edit handler */
  onEditPrice?: () => void;
  /** Size variant */
  size?: "default" | "lg";
  className?: string;
}

function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function formatRelativeTime(timestamp: number): string {
  const delta = Date.now() - timestamp;
  const minutes = Math.floor(delta / (1000 * 60));
  const hours = Math.floor(delta / (1000 * 60 * 60));
  const days = Math.floor(delta / (1000 * 60 * 60 * 24));

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days < 7) return `${days}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

/**
 * PriceModule - Displays price information in a clear, grocery-store style
 * 
 * Shows:
 * - Large display price
 * - Unit price (if available)
 * - Price basis chip (Each, Per lb, etc.)
 * - Store + timestamp
 * - The sale, if there is one
 */
export function PriceModule({
  priceCents,
  priceBasis,
  unitPriceCents,
  unitBasis,
  storeName,
  observedAt,
  promotionText,
  promotionEffectiveCents,
  promotion,
  onRemoveDeal,
  onEditBasis,
  editable = false,
  onEditPrice,
  size = "default",
  className,
}: PriceModuleProps) {
  const isLarge = size === "lg";

  return (
    <div className={cn("space-y-2", className)}>
      {/* Main Price Row */}
      <div className="flex items-baseline gap-3">
        {/* Display Price */}
        <button
          type="button"
          onClick={editable ? onEditPrice : undefined}
          disabled={!editable}
          className={cn(
            "font-bold text-zinc-900 tabular-nums",
            isLarge ? "text-4xl" : "text-2xl",
            editable && "hover:text-emerald-600 transition-colors cursor-pointer",
            !editable && "cursor-default"
          )}
        >
          {formatPrice(priceCents)}
        </button>

        {/* Unit Price (if different from display) */}
        {unitPriceCents && unitBasis && (
          <span className={cn(
            "text-zinc-500",
            isLarge ? "text-base" : "text-sm"
          )}>
            {formatUnitPrice(unitPriceCents, unitBasis)}
          </span>
        )}
      </div>

      {/* Basis + Metadata Row */}
      <div className="flex items-center gap-2 flex-wrap">
        <PriceBasisChip
          basis={priceBasis}
          size={isLarge ? "default" : "sm"}
          onClick={onEditBasis}
        />
      </div>

      {/* The sale, beside the regular price */}
      {promotionText && (
        <div className="flex items-start justify-between gap-3 text-sm">
          <div>
            <DealLine price={{ priceCents, priceBasis, promotionText, promotionEffectiveCents, promotion, observedAt }} />
            {promotion?.unitPriceCents && unitBasis && (
              <span className="text-zinc-500">{formatUnitPrice(promotion.unitPriceCents, unitBasis)} with the sale</span>
            )}
          </div>
          {onRemoveDeal && (
            <button type="button" onClick={onRemoveDeal} className="-my-2.5 shrink-0 py-2.5 text-xs font-medium text-[#6c47ff]">
              Not on sale
            </button>
          )}
        </div>
      )}

      {/* Store + Timestamp */}
      {(storeName || observedAt) && (
        <div className="flex items-center gap-1.5 text-xs text-zinc-500">
          {storeName && (
            <>
              <span>Seen at</span>
              <span className="font-medium text-zinc-700">{storeName}</span>
            </>
          )}
          {storeName && observedAt && <span>·</span>}
          {observedAt && (
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3" />
              {formatRelativeTime(observedAt)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
