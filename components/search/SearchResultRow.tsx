"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { StoreChip } from "@/components/ui/store-chip";
import { ConfidencePill } from "@/components/ui/confidence-pill";
import { PriceBasisChip } from "@/components/ui/price-basis-chip";
import { AddStepper } from "@/components/ui/add-stepper";
import type { PriceBasis } from "@/lib/priceBasisInference";

export interface SearchResultItem {
  _id: string;
  storeId: string;
  productId: string;
  upc: string;
  name: string;
  brand?: string;
  sizeText?: string;
  priceCents: number;
  priceBasis?: string; // "each", "lb", "oz", etc.
  unitPriceCents?: number;
  unitBasis?: string;
  // Legacy fields for backwards compat
  priceType?: "total" | "unit";
  unit?: string;
  unitQuantity?: number;
  // Size range for variable items
  sizeMin?: number;
  sizeMax?: number;
  sizeUnit?: string;
  // Promotion info
  promotionText?: string;
  promotionEffectiveCents?: number;
  // Store brand indicator
  isStoreBrand?: boolean;
  // Timestamps
  observedAt: number;
  updatedAt: number;
  // Store info (joined)
  storeName?: string;
  chainName?: string;
}

interface SearchResultRowProps {
  item: SearchResultItem;
  /** Current quantity in basket (0 = not in basket) */
  basketQuantity?: number;
  /** Called when add/quantity changes */
  onQuantityChange?: (productId: string, quantity: number, upc: string) => void;
  /** Whether to show store info (when viewing "all stores") */
  showStore?: boolean;
  /** Compact mode for smaller screens */
  compact?: boolean;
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

/**
 * SearchResultRow - Modern grocery search result
 * 
 * Features:
 * - Product name, brand, size clearly displayed
 * - Price + unit price + price basis chip
 * - Confidence pill showing data freshness
 * - Store chip (when showing all stores)
 * - Promotion badge when applicable
 * - Store brand indicator
 * - Inline Add→Stepper pattern (one-tap add)
 */
export function SearchResultRow({
  item,
  basketQuantity = 0,
  onQuantityChange,
  showStore = false,
  compact = false,
  className,
}: SearchResultRowProps) {
  // Determine price basis - use new field or fall back to legacy
  const priceBasis = (item.priceBasis ?? 
    (item.priceType === "unit" ? item.unit : "each")) as PriceBasis;
  
  // Compute unit price label
  const unitPriceLabel = item.unitPriceCents && item.unitBasis
    ? formatUnitPrice(item.unitPriceCents, item.unitBasis)
    : null;

  const handleQuantityChange = (quantity: number) => {
    onQuantityChange?.(item.productId, quantity, item.upc);
  };

  return (
    <article
      className={cn(
        "flex items-start gap-3 bg-white transition-colors",
        compact ? "p-2.5 rounded-lg" : "p-3 rounded-xl border border-zinc-100",
        "hover:bg-zinc-50/50",
        className
      )}
    >
      {/* Product Image Placeholder */}
      <div
        className={cn(
          "shrink-0 rounded-lg bg-gradient-to-br from-zinc-100 to-zinc-200 flex items-center justify-center text-zinc-400",
          compact ? "size-12" : "size-14"
        )}
        aria-hidden="true"
      >
        <span className="text-xs font-medium">IMG</span>
      </div>

      {/* Product Info */}
      <div className="flex-1 min-w-0">
        {/* Name + Store Brand Badge */}
        <div className="flex items-start gap-1.5">
          <h3
            className={cn(
              "font-medium text-zinc-900 leading-tight flex-1",
              compact ? "text-sm line-clamp-1" : "text-base line-clamp-2"
            )}
          >
            {item.name}
          </h3>
          {item.isStoreBrand && (
            <span className="shrink-0 px-1.5 py-0.5 text-[9px] font-bold bg-violet-100 text-violet-700 rounded uppercase">
              Store
            </span>
          )}
        </div>

        {/* Brand + Size + Range */}
        <div className="flex items-center gap-1.5 mt-0.5 text-xs text-zinc-500">
          {item.brand && <span>{item.brand}</span>}
          {item.brand && item.sizeText && <span>·</span>}
          {item.sizeText && <span>{item.sizeText}</span>}
          {item.sizeMin && item.sizeMax && (
            <>
              <span>·</span>
              <span>{item.sizeMin}–{item.sizeMax} {item.sizeUnit}</span>
            </>
          )}
        </div>

        {/* Chips row: Store + Basis + Confidence + Promo */}
        <div className="flex items-center gap-1.5 mt-2 flex-wrap">
          {showStore && item.storeName && (
            <StoreChip
              storeName={item.storeName}
              chainName={item.chainName}
              size="sm"
            />
          )}
          <PriceBasisChip basis={priceBasis} size="sm" />
          <ConfidencePill observedAt={item.observedAt} size="sm" />
          {item.promotionText && (
            <span className="px-1.5 py-0.5 text-[9px] font-bold bg-rose-100 text-rose-700 rounded-full uppercase">
              {item.promotionText}
            </span>
          )}
        </div>
      </div>

      {/* Price + Add */}
      <div className="shrink-0 text-right flex flex-col items-end gap-2">
        <div>
          <div className="font-semibold text-zinc-900">
            {formatPrice(item.priceCents)}
          </div>
          {unitPriceLabel && (
            <div className="text-[10px] text-zinc-500">{unitPriceLabel}</div>
          )}
          {item.promotionEffectiveCents && (
            <div className="text-[10px] text-emerald-600 font-medium">
              {formatPrice(item.promotionEffectiveCents)} w/deal
            </div>
          )}
        </div>

        <AddStepper
          quantity={basketQuantity}
          onChange={handleQuantityChange}
          size={compact ? "sm" : "default"}
          iconOnly={compact}
        />
      </div>
    </article>
  );
}

/**
 * SearchResultList - Container for search results with proper semantics
 */
interface SearchResultListProps {
  children: React.ReactNode;
  className?: string;
}

export function SearchResultList({ children, className }: SearchResultListProps) {
  return (
    <section
      aria-label="Search results"
      className={cn("space-y-2", className)}
    >
      {children}
    </section>
  );
}
