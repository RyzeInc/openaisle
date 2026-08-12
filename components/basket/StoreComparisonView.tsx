"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Store, ChevronRight, MapPin, Check, AlertTriangle, Clock } from "lucide-react";

// ============================================
// TYPES
// ============================================

export interface StoreTotal {
  storeId: string;
  storeName: string;
  chainName?: string;
  chainSlug?: string;
  totalCents: number;
  itemCount: number;
  availableCount: number;
  substitutedCount: number;
  unavailableCount: number;
  lastUpdated?: number;
  distance?: number; // miles
}

// ============================================
// STORE COMPARISON VIEW
// ============================================

interface StoreComparisonViewProps {
  stores: StoreTotal[];
  currentStoreId?: string;
  onStoreSelect: (storeId: string) => void;
  isLoading?: boolean;
  className?: string;
}

/**
 * StoreComparisonView - Shows basket total at each store
 * 
 * Like the Basket app, shows a ranked list of stores with
 * the total cost for the current basket at each one.
 */
export function StoreComparisonView({
  stores,
  currentStoreId,
  onStoreSelect,
  isLoading = false,
  className,
}: StoreComparisonViewProps) {
  const formatPrice = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  const formatDistance = (miles: number) => miles < 1 ? `${(miles * 5280).toFixed(0)} ft` : `${miles.toFixed(1)} mi`;

  // Sort by price (cheapest first)
  const sortedStores = React.useMemo(() => {
    return [...stores].sort((a, b) => a.totalCents - b.totalCents);
  }, [stores]);

  const cheapest = sortedStores[0];
  const mostExpensive = sortedStores[sortedStores.length - 1];
  const maxSavings = mostExpensive && cheapest 
    ? mostExpensive.totalCents - cheapest.totalCents 
    : 0;

  if (isLoading) {
    return (
      <div className={cn("space-y-3", className)}>
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-20 rounded-xl bg-zinc-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (stores.length === 0) {
    return (
      <div className={cn("text-center py-8", className)}>
        <Store className="size-8 text-zinc-300 mx-auto mb-3" />
        <p className="text-zinc-500">No stores to compare</p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-2", className)}>
      {/* Header */}
      <div className="flex items-baseline justify-between px-1 mb-4">
        <h2 className="tag-label text-zinc-400">Ranked cheapest first</h2>
        {maxSavings > 0 && (
          <span className="text-sm font-medium text-emerald-600">
            Spread <span className="price-figure">{formatPrice(maxSavings)}</span>
          </span>
        )}
      </div>

      {/* Store List */}
      {sortedStores.map((store, index) => {
        const isCurrent = store.storeId === currentStoreId;
        const isCheapest = index === 0;
        const savingsVsCurrent = currentStoreId && store.storeId !== currentStoreId
          ? (sortedStores.find(s => s.storeId === currentStoreId)?.totalCents ?? 0) - store.totalCents
          : 0;

        return (
          <button
            key={store.storeId}
            type="button"
            onClick={() => onStoreSelect(store.storeId)}
            className={cn(
              "w-full flex items-center gap-3 p-4 rounded-2xl transition-all",
              isCurrent
                ? "bg-emerald-50 border-2 border-emerald-500 shadow-sm"
                : "bg-white border border-zinc-200 hover:border-zinc-300 hover:shadow-sm"
            )}
          >
            {/* Rank/Icon */}
            <div className={cn(
              "shrink-0 size-10 rounded-full flex items-center justify-center font-bold text-sm",
              isCheapest && !isCurrent
                ? "bg-green-100 text-green-700"
                : isCurrent
                  ? "bg-emerald-500 text-white"
                  : "bg-zinc-100 text-zinc-500"
            )}>
              {isCurrent ? <Check className="size-5" /> : index + 1}
            </div>

            {/* Store Info */}
            <div className="flex-1 min-w-0 text-left">
              <div className="flex items-center gap-2">
                <span className={cn(
                  "font-semibold",
                  isCurrent ? "text-emerald-900" : "text-zinc-900"
                )}>
                  {store.storeName}
                </span>
                {isCheapest && !isCurrent && (
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-green-500 text-white rounded-full uppercase">
                    Cheapest
                  </span>
                )}
                {isCurrent && (
                  <span className="px-2 py-0.5 text-[10px] font-bold bg-emerald-600 text-white rounded-full uppercase">
                    Selected
                  </span>
                )}
              </div>

              {/* Item counts / availability */}
              <div className="flex items-center gap-3 mt-0.5 text-xs text-zinc-500">
                <span>{store.availableCount}/{store.itemCount} items</span>
                {store.substitutedCount > 0 && (
                  <span className="text-amber-600">
                    {store.substitutedCount} swapped
                  </span>
                )}
                {store.unavailableCount > 0 && (
                  <span className="text-red-500">
                    {store.unavailableCount} missing
                  </span>
                )}
                {store.distance !== undefined && (
                  <span className="flex items-center gap-1">
                    <MapPin className="size-3" />
                    {formatDistance(store.distance)}
                  </span>
                )}
              </div>
            </div>

            {/* Price */}
            <div className="shrink-0 text-right">
              <div className={cn(
                "price-figure text-lg",
                isCurrent ? "text-emerald-900" : "text-zinc-900"
              )}>
                {formatPrice(store.totalCents)}
              </div>
              {savingsVsCurrent > 0 && (
                <div className="price-figure text-xs text-emerald-600">
                  −{formatPrice(savingsVsCurrent)}
                </div>
              )}
              {savingsVsCurrent < 0 && (
                <div className="price-figure text-xs text-red-500">
                  +{formatPrice(Math.abs(savingsVsCurrent))}
                </div>
              )}
            </div>

            <ChevronRight className={cn(
              "size-5 shrink-0",
              isCurrent ? "text-emerald-500" : "text-zinc-300"
            )} />
          </button>
        );
      })}
    </div>
  );
}

// ============================================
// STORE SWITCH TRANSITION BANNER
// ============================================

interface StoreSwitchBannerProps {
  fromStore: string;
  toStore: string;
  substitutedCount: number;
  unavailableCount: number;
  priceDelta: number; // positive = more expensive
  onDismiss: () => void;
  className?: string;
}

/**
 * StoreSwitchBanner - Shows summary after switching stores
 */
export function StoreSwitchBanner({
  fromStore: _fromStore,
  toStore,
  substitutedCount,
  unavailableCount,
  priceDelta,
  onDismiss,
  className,
}: StoreSwitchBannerProps) {
  const formatPrice = (cents: number) => `$${(Math.abs(cents) / 100).toFixed(2)}`;
  const hasChanges = substitutedCount > 0 || unavailableCount > 0;

  return (
    <div className={cn(
      "bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-4",
      "animate-in slide-in-from-top-4 duration-300",
      className
    )}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1">
          <div className="font-medium text-blue-900">
            Switched to {toStore}
          </div>
          
          <div className="mt-1.5 space-y-1 text-sm text-blue-700">
            {priceDelta !== 0 && (
              <div className="flex items-center gap-1.5">
                {priceDelta > 0 ? (
                  <>
                    <AlertTriangle className="size-4 text-amber-500" />
                    <span>Total increased by <strong>{formatPrice(priceDelta)}</strong></span>
                  </>
                ) : (
                  <>
                    <Check className="size-4 text-green-600" />
                    <span>You&apos;re saving <strong>{formatPrice(priceDelta)}</strong></span>
                  </>
                )}
              </div>
            )}
            
            {substitutedCount > 0 && (
              <div className="flex items-center gap-1.5">
                <Clock className="size-4 text-amber-500" />
                <span><strong>{substitutedCount}</strong> item{substitutedCount > 1 ? "s" : ""} substituted</span>
              </div>
            )}
            
            {unavailableCount > 0 && (
              <div className="flex items-center gap-1.5">
                <AlertTriangle className="size-4 text-red-500" />
                <span><strong>{unavailableCount}</strong> item{unavailableCount > 1 ? "s" : ""} unavailable</span>
              </div>
            )}
            
            {!hasChanges && priceDelta === 0 && (
              <span>All items match perfectly!</span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          className="shrink-0 text-xs text-blue-600 hover:text-blue-800 font-medium"
        >
          Dismiss
        </button>
      </div>
    </div>
  );
}

// ============================================
// SUBSTITUTION INDICATOR
// ============================================

interface SubstitutionIndicatorProps {
  originalName: string;
  originalBrand?: string;
  newName: string;
  newBrand?: string;
  sizeDifference?: string; // e.g., "16oz → 12oz"
  priceDelta: number; // in cents
  onRevert?: () => void;
  onViewAlternatives?: () => void;
  className?: string;
}

/**
 * SubstitutionIndicator - Shows what was swapped
 */
export function SubstitutionIndicator({
  originalName,
  originalBrand,
  newName,
  newBrand,
  sizeDifference,
  priceDelta,
  onRevert,
  onViewAlternatives,
  className,
}: SubstitutionIndicatorProps) {
  const formatPrice = (cents: number) => `$${(Math.abs(cents) / 100).toFixed(2)}`;

  return (
    <div className={cn(
      "bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm",
      className
    )}>
      <div className="flex items-start gap-2">
        <div className="shrink-0 mt-0.5">
          <div className="size-5 rounded-full bg-amber-200 flex items-center justify-center">
            <span className="text-xs">↔</span>
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div className="font-medium text-amber-900">Substituted</div>
          
          <div className="mt-1 text-amber-800">
            <div className="flex items-center gap-1">
              <span className="line-through text-amber-600">
                {originalBrand && `${originalBrand} `}{originalName}
              </span>
              <span>→</span>
            </div>
            <div className="font-medium">
              {newBrand && `${newBrand} `}{newName}
            </div>
          </div>

          {sizeDifference && (
            <div className="mt-1 text-xs text-amber-600">
              Size: {sizeDifference}
            </div>
          )}

          {priceDelta !== 0 && (
            <div className={cn(
              "mt-1 text-xs font-medium",
              priceDelta > 0 ? "text-red-600" : "text-green-600"
            )}>
              {priceDelta > 0 ? "+" : "-"}{formatPrice(priceDelta)} difference
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center gap-3 mt-2">
            {onViewAlternatives && (
              <button
                type="button"
                onClick={onViewAlternatives}
                className="text-xs font-medium text-amber-700 hover:text-amber-900"
              >
                View alternatives
              </button>
            )}
            {onRevert && (
              <button
                type="button"
                onClick={onRevert}
                className="text-xs font-medium text-amber-700 hover:text-amber-900"
              >
                Remove
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
