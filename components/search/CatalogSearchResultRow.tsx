"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";
import type { PricedWithDeal } from "@/lib/deal";
import { DealLine } from "@/components/ui/deal-line";
import { AddStepper } from "@/components/ui/add-stepper";
import { hasNoBarcode } from "@/lib/productNames";
import { Package, Store, TrendingDown } from "lucide-react";

export interface CatalogSearchItem {
  _id: string;
  upc: string;
  name: string;
  brand?: string;
  sizeText?: string;
  imageUrl?: string;
  productType?: string;
  categories?: string[];
  // Price range across all stores
  storeCount: number;
  minPriceCents?: number;
  maxPriceCents?: number;
  hasPriceData: boolean;
  /** The lowest sale price still running, with the regular price it's off. */
  deal?: PricedWithDeal;
}

interface CatalogSearchResultRowProps {
  item: CatalogSearchItem;
  /** Current quantity in basket (0 = not in basket) */
  basketQuantity?: number;
  /** Called when add/quantity changes */
  onQuantityChange?: (productId: string, quantity: number, upc: string) => void;
  /** Called when row is tapped (for details) */
  onTap?: (item: CatalogSearchItem) => void;
  className?: string;
}

function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function formatPriceRange(minCents?: number, maxCents?: number): React.ReactNode {
  if (minCents === undefined || maxCents === undefined) {
    return <span className="text-zinc-400 text-sm">No price data</span>;
  }
  
  if (minCents === maxCents) {
    return <span className="font-semibold text-zinc-900">{formatPrice(minCents)}</span>;
  }
  
  return (
    <span className="font-semibold text-zinc-900">
      {formatPrice(minCents)}
      <span className="text-zinc-400 font-normal mx-1">–</span>
      {formatPrice(maxCents)}
    </span>
  );
}

/**
 * CatalogSearchResultRow - Store-agnostic product search result
 * 
 * Shows product info with price range across all stores where the product
 * has been scanned. Used for the main search experience where users search
 * for products globally, then compare specific store prices in basket.
 */
export function CatalogSearchResultRow({
  item,
  basketQuantity = 0,
  onQuantityChange,
  onTap,
  className,
}: CatalogSearchResultRowProps) {
  const handleQuantityChange = (quantity: number) => {
    onQuantityChange?.(item._id, quantity, item.upc);
  };

  const handleRowClick = () => {
    onTap?.(item);
  };

  // Calculate savings potential
  const savingsPercent = item.minPriceCents && item.maxPriceCents && item.minPriceCents < item.maxPriceCents
    ? Math.round(((item.maxPriceCents - item.minPriceCents) / item.maxPriceCents) * 100)
    : 0;

  return (
    <div
      className={cn(
        "bg-white rounded-xl border border-zinc-200 p-3 transition-all",
        onTap && "cursor-pointer hover:border-zinc-300 active:scale-[0.99]",
        className
      )}
      onClick={onTap ? handleRowClick : undefined}
    >
      <div className="flex items-start gap-3">
        {/* Product Image */}
        <div className="relative flex-shrink-0">
          {item.imageUrl ? (
            <Image
              src={item.imageUrl}
              alt={item.name}
              width={64}
              height={64}
              className="object-contain rounded-lg bg-zinc-50"
            />
          ) : (
            <div className="w-16 h-16 rounded-lg bg-zinc-100 flex items-center justify-center">
              <Package className="w-6 h-6 text-zinc-400" />
            </div>
          )}
          
          {/* Quantity badge if in basket */}
          {basketQuantity > 0 && (
            <div className="absolute -top-1.5 -right-1.5 bg-emerald-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center shadow-sm">
              {basketQuantity}
            </div>
          )}
        </div>

        {/* Product Info */}
        <div className="flex-1 min-w-0">
          {/* Name */}
          <h3 className="font-medium text-zinc-900 text-sm leading-tight line-clamp-2">
            {item.name}
          </h3>

          {/* Brand & Size */}
          <div className="flex items-center gap-1.5 mt-0.5 text-xs text-zinc-500">
            {item.brand && <span>{item.brand}</span>}
            {item.brand && item.sizeText && <span>·</span>}
            {item.sizeText && <span>{item.sizeText}</span>}
          </div>

          {item.deal && <DealLine price={item.deal} className="mt-1.5 text-xs" />}

          {/* Price Range & Store Count */}
          <div className="mt-2 flex items-center gap-2">
            {formatPriceRange(item.minPriceCents, item.maxPriceCents)}
            
            {item.hasPriceData && (
              <span className="inline-flex items-center gap-1 text-xs text-zinc-500 bg-zinc-100 px-1.5 py-0.5 rounded">
                <Store className="w-3 h-3" />
                {item.storeCount} store{item.storeCount !== 1 ? "s" : ""}
              </span>
            )}
            
            {/* Savings indicator */}
            {savingsPercent >= 10 && (
              <span className="inline-flex items-center gap-0.5 text-xs text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded font-medium">
                <TrendingDown className="w-3 h-3" />
                Save {savingsPercent}%
              </span>
            )}
          </div>

          {/* UPC (small) */}
          <p className="text-[10px] text-zinc-400 font-mono mt-1">{hasNoBarcode(item.upc) ? "No barcode yet" : item.upc}</p>
        </div>

        {/* Add to Basket */}
        <div className="flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          <AddStepper
            quantity={basketQuantity}
            onChange={handleQuantityChange}
            max={99}
            size="sm"
          />
        </div>
      </div>
    </div>
  );
}

/**
 * Container for catalog search results
 */
export function CatalogSearchResultList({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-2", className)} role="list">
      {children}
    </div>
  );
}
