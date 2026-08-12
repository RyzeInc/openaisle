"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Check, ChevronRight, TrendingDown, AlertTriangle } from "lucide-react";

// ============================================
// TYPES
// ============================================

export interface StoreCompareChip {
  storeId: string;
  storeName: string;
  chainName?: string;
  chainSlug?: string;
  totalCents: number;
  itemCount: number;
  availableCount: number;
  substitutedCount: number;
  unavailableCount: number;
}

// ============================================
// STORE COMPARE CHIPS
// ============================================

interface StoreCompareChipsProps {
  stores: StoreCompareChip[];
  selectedStoreId?: string;
  onSelect: (storeId: string) => void;
  isLoading?: boolean;
  className?: string;
}

/**
 * StoreCompareChips - Horizontal scrolling store totals
 * 
 * The "same cart, different store" signature UX:
 * - Shows basket total at each store as a horizontal chip
 * - Sorted by price (cheapest first)
 * - One tap switches the basket view
 * - Highlights cheapest and current selection
 */
export function StoreCompareChips({
  stores,
  selectedStoreId,
  onSelect,
  isLoading = false,
  className,
}: StoreCompareChipsProps) {
  const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  // Sort by price (cheapest first)
  const sortedStores = React.useMemo(() => {
    return [...stores].sort((a, b) => a.totalCents - b.totalCents);
  }, [stores]);

  const cheapestId = sortedStores[0]?.storeId;
  const selectedTotal = stores.find(s => s.storeId === selectedStoreId)?.totalCents ?? 0;

  if (isLoading) {
    return (
      <div className={cn("flex gap-2 overflow-x-auto pb-2 -mx-1 px-1", className)}>
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="shrink-0 h-14 w-28 rounded-xl bg-black/10 animate-pulse" />
        ))}
      </div>
    );
  }

  if (stores.length === 0) {
    return null;
  }

  return (
    <div className={cn("relative", className)}>
      {/* Horizontal scrolling container */}
      <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-hide">
        {sortedStores.map((store) => {
          const isSelected = store.storeId === selectedStoreId;
          const isCheapest = store.storeId === cheapestId;
          const savings = selectedTotal - store.totalCents;
          const hasIssues = store.substitutedCount > 0 || store.unavailableCount > 0;

          return (
            <button
              key={store.storeId}
              type="button"
              onClick={() => onSelect(store.storeId)}
              className={cn(
                "shrink-0 flex flex-col items-start rounded-xl px-3 py-2 min-w-[100px] transition-all",
                isSelected
                  ? "bg-[#6c47ff] text-white shadow-md shadow-[#6c47ff]/30"
                  : "bg-white/70 border border-black/10 text-black hover:border-[#6c47ff]/30 hover:shadow-sm"
              )}
            >
              {/* Store name */}
              <div className="flex items-center gap-1 w-full">
                <span className={cn(
                  "text-xs font-medium truncate flex-1",
                  isSelected ? "text-white" : "text-black/60"
                )}>
                  {store.chainName ?? store.storeName}
                </span>
                {isSelected && <Check className="size-3 shrink-0" />}
                {isCheapest && !isSelected && (
                  <TrendingDown className="size-3 shrink-0 text-green-500" />
                )}
              </div>

              {/* Total */}
              <span className={cn(
                "price-figure text-lg",
                isSelected ? "text-white" : "text-black"
              )}>
                {formatPrice(store.totalCents)}
              </span>

              {/* Savings indicator (when not selected) */}
              {!isSelected && savings > 0 && (
                <span className="text-[10px] font-medium text-emerald-600">
                  Save <span className="price-figure">{formatPrice(savings)}</span>
                </span>
              )}

              {/* Issues indicator */}
              {hasIssues && (
                <span className={cn(
                  "text-[10px] flex items-center gap-0.5",
                  isSelected ? "text-white/80" : "text-amber-600"
                )}>
                  <AlertTriangle className="size-2.5" />
                  {store.substitutedCount > 0 && `${store.substitutedCount} swapped`}
                  {store.substitutedCount > 0 && store.unavailableCount > 0 && ", "}
                  {store.unavailableCount > 0 && `${store.unavailableCount} missing`}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Fade indicators for scroll */}
      <div className="absolute right-0 top-0 bottom-2 w-8 bg-gradient-to-l from-[#F4EFE6] to-transparent pointer-events-none" />
    </div>
  );
}

// ============================================
// SUBSTITUTION BANNER
// ============================================

interface SubstitutionBannerProps {
  substitutedCount: number;
  unavailableCount: number;
  onReviewSubstitutions: () => void;
  className?: string;
}

/**
 * SubstitutionBanner - Shows when items were swapped or missing
 * 
 * Maintains trust: "we never silently swap without telling them"
 */
export function SubstitutionBanner({
  substitutedCount,
  unavailableCount,
  onReviewSubstitutions,
  className,
}: SubstitutionBannerProps) {
  if (substitutedCount === 0 && unavailableCount === 0) return null;

  return (
    <div className={cn(
      "flex items-center justify-between gap-3 p-3 rounded-xl bg-amber-50 border border-amber-200",
      className
    )}>
      <div className="flex items-center gap-2">
        <AlertTriangle className="size-5 text-amber-600 shrink-0" />
        <div className="text-sm">
          {substitutedCount > 0 && (
            <span className="text-amber-800">
              {substitutedCount} item{substitutedCount > 1 ? "s" : ""} swapped
            </span>
          )}
          {substitutedCount > 0 && unavailableCount > 0 && (
            <span className="text-amber-600"> · </span>
          )}
          {unavailableCount > 0 && (
            <span className="text-amber-800">
              {unavailableCount} unavailable
            </span>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onReviewSubstitutions}
        className="text-sm font-medium text-amber-700 hover:text-amber-800 flex items-center gap-1"
      >
        Review
        <ChevronRight className="size-4" />
      </button>
    </div>
  );
}

// ============================================
// BASKET TOTAL SUMMARY
// ============================================

interface BasketTotalProps {
  totalCents: number;
  itemCount: number;
  storeName?: string;
  savings?: number; // compared to most expensive option
  className?: string;
}

/**
 * BasketTotal - Clean total display
 */
export function BasketTotal({
  totalCents,
  itemCount,
  storeName,
  savings,
  className,
}: BasketTotalProps) {
  const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;

  return (
    <div className={cn("bg-white rounded-2xl p-4", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <p className="tag-label text-zinc-400">Basket total</p>
          <p className="mt-1 text-sm text-zinc-500">
            {itemCount} item{itemCount !== 1 ? "s" : ""} at{" "}
            <span className="font-medium text-zinc-700">{storeName ?? "selected store"}</span>
          </p>
          {savings && savings > 0 && (
            <p className="mt-0.5 text-sm font-medium text-emerald-600">
              Saving <span className="price-figure">{formatPrice(savings)}</span> vs
              other stores
            </p>
          )}
        </div>
        <p className="price-figure shrink-0 text-3xl text-zinc-900">
          {formatPrice(totalCents)}
        </p>
      </div>
    </div>
  );
}
