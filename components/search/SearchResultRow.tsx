"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { StoreChip } from "@/components/ui/store-chip";
import { ConfidencePill } from "@/components/ui/confidence-pill";
import { AddStepper } from "@/components/ui/add-stepper";

export interface SearchResultItem {
  _id: string;
  storeId: string;
  productId: string;
  upc: string;
  name: string;
  brand?: string;
  sizeText?: string;
  priceCents: number;
  priceType: "total" | "unit";
  unit?: string;
  unitQuantity?: number;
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

function formatUnitPrice(item: SearchResultItem): string | null {
  if (item.priceType !== "unit") return null;
  const unitLabel = item.unitQuantity 
    ? `${item.unitQuantity} ${item.unit ?? "unit"}` 
    : item.unit ?? "unit";
  return `/${unitLabel}`;
}

/**
 * SearchResultRow - Modern grocery search result
 * 
 * Features:
 * - Product name, brand, size clearly displayed
 * - Price + unit price always visible
 * - Confidence pill showing data freshness
 * - Store chip (when showing all stores)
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
  const unitPriceLabel = formatUnitPrice(item);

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
        {/* Name */}
        <h3
          className={cn(
            "font-medium text-zinc-900 leading-tight",
            compact ? "text-sm line-clamp-1" : "text-base line-clamp-2"
          )}
        >
          {item.name}
        </h3>

        {/* Brand + Size */}
        <div className="flex items-center gap-1.5 mt-0.5 text-xs text-zinc-500">
          {item.brand && <span>{item.brand}</span>}
          {item.brand && item.sizeText && <span>·</span>}
          {item.sizeText && <span>{item.sizeText}</span>}
        </div>

        {/* Chips row: Store + Confidence */}
        <div className="flex items-center gap-1.5 mt-2 flex-wrap">
          {showStore && item.storeName && (
            <StoreChip
              storeName={item.storeName}
              chainName={item.chainName}
              size="sm"
            />
          )}
          <ConfidencePill observedAt={item.observedAt} size="sm" />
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
