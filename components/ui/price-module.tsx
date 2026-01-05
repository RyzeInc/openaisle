"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { PriceBasisChip } from "./price-basis-chip";
import { Clock } from "lucide-react";
import type { PriceBasis } from "@/lib/priceBasisInference";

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

function formatUnitPrice(cents: number, unit: string): string {
  if (cents < 100) {
    return `${cents.toFixed(cents % 1 === 0 ? 0 : 2)}¢/${unit}`;
  }
  return `$${(cents / 100).toFixed(2)}/${unit}`;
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
 * - Promotion badge (if applicable)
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

        {/* Promotion Badge */}
        {promotionText && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-700 uppercase">
            {promotionText}
          </span>
        )}
      </div>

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

      {/* Promotion effective price */}
      {promotionText && promotionEffectiveCents && (
        <div className="text-xs text-emerald-600 font-medium">
          Effective: {formatPrice(promotionEffectiveCents)} each with deal
        </div>
      )}
    </div>
  );
}
