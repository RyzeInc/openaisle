"use client";

import React, { useMemo, useState, useCallback } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

import { useOwnerKey } from "@/lib/useOwnerKey";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";

// New UI components
import { StoreLensSwitcher, StoreDiffSummary, type Store } from "./StoreLensSwitcher";
import { BasketItemRow, BasketItemList, BasketSummary, type BasketItem } from "./BasketItemRow";
import { SkeletonBasketRow } from "@/components/ui/skeleton";

/**
 * BasketTab - Modern grocery basket with store comparison
 * 
 * Features:
 * - Single-store view (default) with clear totals
 * - Compare mode for cross-store price comparison
 * - Inline quantity editing with stepper
 * - Match badges when items differ between stores
 * - Skeleton loading states
 */

// Helper to parse price strings like "$4.99" to cents
function parsePriceToCents(priceStr: string): number {
  const match = priceStr.match(/\$?([\d.]+)/);
  if (!match) return 0;
  return Math.round(parseFloat(match[1]) * 100);
}

export default function BasketTab() {
  const ownerKey = useOwnerKey();
  const { currentStoreId, setCurrent } = useLocalStoreIds();
  
  // Compare mode state
  const [showCompare, setShowCompare] = useState(false);
  const [compareStoreId, setCompareStoreId] = useState<string | null>(null);

  // Fetch stores from Convex
  const stores = useQuery(api.stores.listStores, {});
  
  // Fetch basket data using the Convex basket query
  const basketData = useQuery(
    api.baskets.getBasketView,
    ownerKey
      ? {
          ownerKey,
          currentStoreId: currentStoreId as Id<"stores"> | undefined,
          compareStoreId: compareStoreId as Id<"stores"> | undefined,
        }
      : "skip"
  );

  // Also fetch items as fallback (existing data)
  const legacyItems = useQuery(api.items.list, {});

  // Convert stores to Store type
  const storesList: Store[] = useMemo(() => {
    return (stores ?? []).map((s) => ({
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
    // If we have real basket data, use it
    if (basketData?.lines) {
      return basketData.lines.map((line) => ({
        id: line.id,
        productId: line.id,
        upc: line.upc ?? undefined,
        name: line.name,
        brand: line.brand ?? undefined,
        quantity: line.quantity,
        currentPriceCents: line.currentPrice ? parsePriceToCents(line.currentPrice) : undefined,
        comparePriceCents: line.comparePrice ? parsePriceToCents(line.comparePrice) : undefined,
        observedAt: line.updatedAt,
        matchType: "exact" as const,
      }));
    }

    // Fallback to legacy items
    if (legacyItems) {
      return legacyItems.map((item) => ({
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

  const handleQuantityChange = useCallback((itemId: string, quantity: number) => {
    // TODO: Wire up to Convex mutation
    console.log("Quantity change:", itemId, quantity);
  }, []);

  const handleRemove = useCallback((itemId: string) => {
    // TODO: Wire up to Convex mutation
    console.log("Remove item:", itemId);
  }, []);

  const handleSwap = useCallback((itemId: string) => {
    // TODO: Open swap options sheet
    console.log("Swap item:", itemId);
  }, []);

  const isLoading = stores === undefined || (ownerKey && basketData === undefined && legacyItems === undefined);
  const isEmpty = !isLoading && basketItems.length === 0;

  return (
    <main className="min-h-dvh bg-zinc-50 text-zinc-950 pb-28">
      <div className="max-w-xl mx-auto">
        {/* Header */}
        <header className="sticky top-0 z-40 bg-zinc-50/95 backdrop-blur-sm px-4 pt-4 pb-3 border-b border-zinc-100">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Basket</h1>
              {ownerKey && (
                <p className="text-xs text-zinc-400 mt-0.5 font-mono truncate max-w-[180px]">
                  {ownerKey}
                </p>
              )}
            </div>

            {/* Toggle Compare Mode */}
            <button
              type="button"
              onClick={() => setShowCompare(!showCompare)}
              className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${
                showCompare
                  ? "bg-blue-100 text-blue-700"
                  : "bg-zinc-100 text-zinc-600 hover:bg-zinc-200"
              }`}
            >
              {showCompare ? "Hide Compare" : "Compare Stores"}
            </button>
          </div>

          {/* Store Selector */}
          <StoreLensSwitcher
            currentStore={currentStore}
            stores={storesList}
            onStoreChange={handleStoreChange}
            compareStore={compareStore}
            onCompareChange={handleCompareChange}
            showCompare={showCompare}
            isLoading={stores === undefined}
          />
        </header>

        {/* Content */}
        <div className="px-4 py-4 space-y-4">
          {/* Summary */}
          <BasketSummary
            itemCount={basketItems.length}
            totalCents={totals.current}
            compareTotalCents={showCompare && compareStore ? totals.compare : undefined}
            storeName={currentStore?.name}
            compareStoreName={compareStore?.name}
          />

          {/* Diff Summary (when comparing) */}
          {showCompare && compareStore && basketItems.length > 0 && (
            <StoreDiffSummary
              matched={basketItems.length}
              sizeChanged={0}
              substituted={0}
              missing={0}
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
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-center">
              <div className="text-4xl mb-3">🛒</div>
              <h3 className="font-medium text-zinc-900 mb-1">Your basket is empty</h3>
              <p className="text-sm text-zinc-500">
                Scan products or search to add items to your basket
              </p>
            </div>
          )}

          {/* Basket Items */}
          {!isLoading && !isEmpty && (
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
          )}
        </div>
      </div>
    </main>
  );
}
