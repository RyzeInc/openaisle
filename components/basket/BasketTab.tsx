"use client";

import React, { useMemo, useState, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

import { useOwnerKey } from "@/lib/useOwnerKey";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";
import { useToast } from "@/components/ui/toast";

// New UI components
import { StoreLensSwitcher, StoreDiffSummary, type Store } from "./StoreLensSwitcher";
import { BasketItemRow, BasketItemList, BasketSummary, type BasketItem } from "./BasketItemRow";
import { StoreComparisonView, type StoreTotal } from "./StoreComparisonView";
import { StoreCompareChips, SubstitutionBanner, BasketTotal } from "./StoreCompareChips";
import { SkeletonBasketRow } from "@/components/ui/skeleton";
import { ErrorBoundary } from "@/components/ui/error";
import { useTabs } from "@/components/tabs/TabShell";
import { EmptyBasketIllustration } from "@/components/ui/illustrations";
import type { MatchType } from "@/components/ui/match-badge";

/**
 * BasketTab - Modern grocery basket with store comparison
 * 
 * Features:
 * - Single-store view (default) with clear totals
 * - Compare mode for cross-store price comparison
 * - Inline quantity editing with stepper
 * - Match badges when items differ between stores
 * - Skeleton loading states
 * - Toast notifications for errors
 */

function BasketContent() {
  const ownerKey = useOwnerKey();
  const { currentStoreId, setCurrent } = useLocalStoreIds();
  const { addToast } = useToast();
  const { setActiveTab } = useTabs();
  
  // Compare mode state
  const [showCompare, setShowCompare] = useState(false);
  const [showAllStores, setShowAllStores] = useState(false);
  const [compareStoreId, setCompareStoreId] = useState<string | null>(null);

  // Mutations
  const updateQuantity = useMutation(api.baskets.updateQuantity);
  const removeItem = useMutation(api.baskets.removeItem);
  const clearBasket = useMutation(api.baskets.clearBasket);

  // Fetch stores from Convex
  const stores = useQuery(api.stores.listStores, {});
  
  // Fetch detailed basket data with full price info
  const basketData = useQuery(
    api.baskets.getDetailedBasketView,
    ownerKey
      ? {
          ownerKey,
          currentStoreId: (currentStoreId ?? undefined) as Id<"stores"> | undefined,
          compareStoreId: (compareStoreId ?? undefined) as Id<"stores"> | undefined,
        }
      : "skip"
  );

  // Fetch real store totals for comparison chips
  const basketStoreTotals = useQuery(
    api.baskets.getBasketStoreTotals,
    ownerKey ? { ownerKey } : "skip"
  );

  // Also fetch items as fallback (existing data)
  const legacyItems = useQuery(api.items.list, {});

  // Convert stores to Store type
  const storesList: Store[] = useMemo(() => {
    if (!stores) return [];
    return stores.map((s: { _id: string; name: string; chainName: string; chainSlug: string }) => ({
      id: s._id,
      name: s.name,
      chainName: s.chainName,
      chainSlug: s.chainSlug,
    }));
  }, [stores]);

  const currentStore = storesList.find((s) => s.id === currentStoreId) ?? null;
  const compareStore = storesList.find((s) => s.id === compareStoreId) ?? null;

  // Transform basket data to BasketItem format
  const basketItems: BasketItem[] = useMemo(() => {
    // Define the line type from basketData
    type BasketLine = {
      id: string;
      productId?: string;
      upc?: string;
      name: string;
      brand?: string;
      sizeText?: string;
      quantity: number;
      currentPriceCents?: number;
      comparePriceCents?: number;
      currentObservedAt?: number;
      updatedAt?: number;
      matchType?: MatchType;
    };

    type LegacyItem = {
      _id: string;
      name: string;
      brand?: string;
      size?: string;
      price?: number;
      createdAt?: number;
    };

    // If we have real basket data, use it
    if (basketData?.lines) {
      return (basketData.lines as BasketLine[]).map((line: BasketLine) => ({
        id: line.id,
        productId: line.productId ?? line.id,
        upc: line.upc ?? undefined,
        name: line.name,
        brand: line.brand ?? undefined,
        sizeText: line.sizeText ?? undefined,
        quantity: line.quantity,
        currentPriceCents: line.currentPriceCents ?? undefined,
        comparePriceCents: line.comparePriceCents ?? undefined,
        observedAt: line.currentObservedAt ?? line.updatedAt,
        matchType: line.matchType,
      }));
    }

    // Fallback to legacy items
    if (legacyItems) {
      return (legacyItems as LegacyItem[]).map((item: LegacyItem) => ({
        id: String(item._id),
        productId: String(item._id),
        name: item.name,
        brand: item.brand,
        sizeText: item.size,
        quantity: 1,
        currentPriceCents: Math.round((item.price ?? 0) * 100),
        observedAt: item.createdAt,
        matchType: "exact" as const,
      }));
    }

    return [];
  }, [basketData, legacyItems]);

  // Calculate match type counts for diff summary
  const matchCounts = useMemo(() => {
    const counts = { matched: 0, sizeChanged: 0, substituted: 0, missing: 0 };
    for (const item of basketItems) {
      if (item.matchType === "exact" || item.matchType === "equivalent") counts.matched++;
      else if (item.matchType === "different-size") counts.sizeChanged++;
      else if (item.matchType === "substitute") counts.substituted++;
      else if (item.matchType === "missing") counts.missing++;
    }
    return counts;
  }, [basketItems]);

  // Calculate totals - using direct calculation instead of useMemo to avoid React Compiler issues
  const totals = basketData?.totals 
    ? {
        current: basketData.totals.current,
        compare: basketData.totals.compare,
        delta: basketData.totals.delta,
      }
    : {
        current: basketItems.reduce(
          (sum, item) => sum + (item.currentPriceCents ?? 0) * item.quantity,
          0
        ),
        compare: 0,
        delta: 0,
      };

  // Real store totals from API
  const storeTotals: StoreTotal[] = useMemo(() => {
    if (!basketStoreTotals?.stores?.length) return [];
    
    return basketStoreTotals.stores.map((store: {
      storeId: string;
      storeName: string;
      chainName: string;
      chainSlug: string;
      totalCents: number;
      itemCount: number;
      availableCount: number;
      substitutedCount: number;
      unavailableCount: number;
    }) => ({
      storeId: String(store.storeId),
      storeName: store.storeName,
      chainName: store.chainName,
      chainSlug: store.chainSlug,
      totalCents: store.totalCents,
      itemCount: store.itemCount,
      availableCount: store.availableCount,
      substitutedCount: store.substitutedCount,
      unavailableCount: store.unavailableCount,
      distance: 0, // TODO: calculate from user location
    }));
  }, [basketStoreTotals]);

  // Handlers
  const handleStoreChange = useCallback((storeId: string | null) => {
    setCurrent(storeId);
  }, [setCurrent]);

  const handleCompareChange = useCallback((storeId: string | null) => {
    setCompareStoreId(storeId);
    if (storeId) {
      setShowCompare(true);
    }
  }, []);

  const handleStoreSelectFromComparison = useCallback((storeId: string) => {
    setCurrent(storeId);
    setShowAllStores(false);
    addToast({
      type: "success",
      title: `Switched to ${storesList.find(s => s.id === storeId)?.name ?? "store"}`,
    });
  }, [setCurrent, storesList, addToast]);

  const handleQuantityChange = useCallback(async (itemId: string, quantity: number) => {
    try {
      await updateQuantity({
        itemId: itemId as Id<"basketItems">,
        quantity,
      });
    } catch (error) {
      console.error("Failed to update quantity:", error);
      addToast({
        type: "error",
        title: "Couldn't update quantity",
        message: "Please try again",
      });
    }
  }, [updateQuantity, addToast]);

  const handleRemove = useCallback(async (itemId: string) => {
    try {
      await removeItem({
        itemId: itemId as Id<"basketItems">,
      });
      addToast({
        type: "success",
        title: "Item removed",
      });
    } catch (error) {
      console.error("Failed to remove item:", error);
      addToast({
        type: "error",
        title: "Couldn't remove item",
        message: "Please try again",
      });
    }
  }, [removeItem, addToast]);

  const handleClearBasket = useCallback(async () => {
    if (!ownerKey) return;
    if (!confirm("Clear all items from your basket?")) return;
    try {
      await clearBasket({ ownerKey });
      addToast({
        type: "success",
        title: "Basket cleared",
      });
    } catch (error) {
      console.error("Failed to clear basket:", error);
      addToast({
        type: "error",
        title: "Couldn't clear basket",
        message: "Please try again",
      });
    }
  }, [ownerKey, clearBasket, addToast]);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleSwap = useCallback((_itemId: string) => {
    // TODO: Open swap options sheet - future feature
    addToast({
      type: "info",
      title: "Coming soon",
      message: "Swap options will be available in a future update",
    });
  }, [addToast]);

  const isLoading = stores === undefined || (ownerKey && basketData === undefined && legacyItems === undefined);
  const isEmpty = !isLoading && basketItems.length === 0;

  return (
    <main className="min-h-dvh bg-[#F4EFE6] text-zinc-950 pb-28">
      <div className="max-w-xl mx-auto">
        {/* Header */}
        <header className="sticky top-0 z-40 bg-[#F4EFE6]/95 backdrop-blur-sm px-4 pt-4 pb-3 border-b border-black/10">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Basket</h1>
              {basketItems.length > 0 && (
                <p className="text-sm text-zinc-500">
                  {basketItems.length} item{basketItems.length !== 1 ? "s" : ""}
                </p>
              )}
            </div>

            {/* View Mode Toggle */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAllStores(!showAllStores)}
                className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                  showAllStores
                    ? "bg-emerald-500 text-white"
                    : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
                }`}
              >
                Compare Stores
              </button>
            </div>
          </div>

          {/* Store Comparison Chips - the signature "same cart, different store" UX */}
          {basketItems.length > 0 && (
            <StoreCompareChips
              stores={storeTotals}
              selectedStoreId={currentStoreId ?? undefined}
              onSelect={(storeId) => {
                handleStoreChange(storeId);
                addToast({
                  type: "success",
                  title: `Viewing prices at ${storesList.find(s => s.id === storeId)?.name ?? "store"}`,
                });
              }}
              isLoading={stores === undefined}
              className="mt-2"
            />
          )}
        </header>

        {/* Content */}
        <div className="px-4 py-4 space-y-4">
          {/* All Stores Comparison View (expanded list) */}
          {showAllStores && basketItems.length > 0 && (
            <StoreComparisonView
              stores={storeTotals}
              currentStoreId={currentStoreId ?? undefined}
              onStoreSelect={handleStoreSelectFromComparison}
              isLoading={stores === undefined}
            />
          )}

          {/* Substitution Banner - maintains trust */}
          {!showAllStores && (matchCounts.substituted > 0 || matchCounts.missing > 0) && (
            <SubstitutionBanner
              substitutedCount={matchCounts.substituted}
              unavailableCount={matchCounts.missing}
              onReviewSubstitutions={() => {
                addToast({
                  type: "info",
                  title: "Coming soon",
                  message: "Substitution review will be available soon",
                });
              }}
            />
          )}

          {/* Total Summary (when not in all-stores view) */}
          {!showAllStores && basketItems.length > 0 && (
            <BasketTotal
              totalCents={totals.current}
              itemCount={basketItems.length}
              storeName={currentStore?.name}
              savings={storeTotals.length > 1 
                ? Math.max(0, storeTotals[storeTotals.length - 1]?.totalCents - totals.current)
                : undefined
              }
            />
          )}

          {/* Loading State */}
          {isLoading && (
            <BasketItemList>
              {Array.from({ length: 3 }).map((_, i) => (
                <SkeletonBasketRow key={i} />
              ))}
            </BasketItemList>
          )}

          {/* Empty State */}
          {isEmpty && (
            <div className="rounded-2xl border border-black/10 bg-white/80 p-8 text-center">
              <div className="flex justify-center mb-4">
                <EmptyBasketIllustration />
              </div>
              <h3 className="font-medium text-zinc-900 mb-1">Your basket is empty</h3>
              <p className="text-sm text-zinc-500 mb-4">
                Scan products or search to add items to your basket
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("search")}
                className="inline-flex items-center justify-center px-4 py-2 bg-black text-white text-sm font-medium rounded-xl hover:bg-black/90 transition-colors"
              >
                Start Shopping
              </button>
            </div>
          )}

          {/* Basket Items */}
          {!isLoading && !isEmpty && (
            <>
              <BasketItemList>
                {basketItems.map((item) => (
                  <BasketItemRow
                    key={item.id}
                    item={item}
                    showComparison={showCompare && !!compareStore}
                    onQuantityChange={handleQuantityChange}
                    onRemove={handleRemove}
                    onSwap={handleSwap}
                  />
                ))}
              </BasketItemList>

              {/* Clear Basket */}
              <div className="pt-4 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={handleClearBasket}
                  className="w-full py-2 text-sm text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                >
                  Clear Basket
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
}

/**
 * BasketTab with error boundary wrapper
 */
export default function BasketTab() {
  return (
    <ErrorBoundary>
      <BasketContent />
    </ErrorBoundary>
  );
}
