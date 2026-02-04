"use client";

import React, { useMemo, useState, useCallback } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

import { useOwnerKey } from "@/lib/useOwnerKey";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";
import { useToast } from "@/components/ui/toast";

// New UI components
import { type Store } from "./StoreLensSwitcher";
import { BasketItemRow, type BasketItem } from "./BasketItemRow";
import { StoreComparisonView, type StoreTotal } from "./StoreComparisonView";
import { StoreCompareChips, SubstitutionBanner, BasketTotal } from "./StoreCompareChips";
import { StoreSelector, type StoreOption } from "./StoreSelector";
import { InfoMenu, InfoButton } from "./InfoMenu";
import { ProductDetailSheet } from "./ProductDetailSheet";
import { SwipeableRow } from "@/components/ui/swipeable-row";
import { SkeletonBasketRow } from "@/components/ui/skeleton";
import { ErrorBoundary } from "@/components/ui/error";
import { useTabs } from "@/components/tabs/TabShell";
import { EmptyBasketIllustration } from "@/components/ui/illustrations";
import type { MatchType } from "@/components/ui/match-badge";
import type { VerificationLevel } from "@/components/ui/verification-badge";
import { Trash2 } from "lucide-react";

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
  
  // Selection mode for multi-delete
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  
  // Info menu state
  const [showInfoMenu, setShowInfoMenu] = useState(false);
  
  // Product detail sheet state
  const [detailItem, setDetailItem] = useState<BasketItem | null>(null);

  // Mutations
  const updateQuantity = useMutation(api.baskets.updateQuantity);
  const removeItem = useMutation(api.baskets.removeItem);
  const clearBasket = useMutation(api.baskets.clearBasket);

  // Fetch stores from Convex (only visible locations)
  const stores = useQuery(api.stores.listVisibleStoreLocations, {});
  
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

  // Also fetch items as fallback (existing data) - skip if not authenticated
  const legacyItems = useQuery(api.items.list, ownerKey ? {} : "skip");

  // Convert stores to Store type - filter to only visible locations
  const storesList: Store[] = useMemo(() => {
    if (!stores) return [];
    return stores
      .filter((s: { _id: string; name: string; chainName: string; chainSlug: string; kind: string; hidden?: boolean }) => 
        s.kind === "location" && s.hidden !== true
      )
      .map((s: { _id: string; name: string; chainName: string; chainSlug: string }) => ({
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
      imageUrl?: string;
      verificationLevel?: VerificationLevel;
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
        imageUrl: line.imageUrl ?? undefined,
        verificationLevel: line.verificationLevel ?? "initial" as VerificationLevel,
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
        verificationLevel: "initial" as VerificationLevel,
      }));
    }

    return [];
  }, [basketData, legacyItems]);
  
  // Convert stores to StoreOption format for the selector
  const storeOptions: StoreOption[] = useMemo(() => {
    if (!stores) return [];
    return stores.map((s: { _id: string; name: string; chainName: string; chainSlug: string; address?: string }) => ({
      id: s._id,
      name: s.name,
      chainName: s.chainName,
      chainSlug: s.chainSlug,
      address: s.address,
    }));
  }, [stores]);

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

  const _handleCompareChange = useCallback((storeId: string | null) => {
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

  // Handle item tap - open product detail sheet (no navigation!)
  const handleItemTap = useCallback((itemId: string) => {
    const item = basketItems.find(i => i.id === itemId);
    if (item) {
      setDetailItem(item);
    }
  }, [basketItems]);
  
  // Handle view full details - only for when user really wants to navigate
  const handleViewFullDetails = useCallback((productId: string) => {
    window.location.href = `/product/${productId}`;
  }, []);

  // Selection mode handlers
  const handleSelectionChange = useCallback((itemId: string, selected: boolean) => {
    setSelectedItems(prev => {
      const next = new Set(prev);
      if (selected) {
        next.add(itemId);
      } else {
        next.delete(itemId);
      }
      return next;
    });
  }, []);

  const handleDeleteSelected = useCallback(async () => {
    if (selectedItems.size === 0) return;
    
    try {
      for (const itemId of selectedItems) {
        await removeItem({ itemId: itemId as Id<"basketItems"> });
      }
      addToast({
        type: "success",
        title: `Removed ${selectedItems.size} item${selectedItems.size > 1 ? "s" : ""}`,
      });
      setSelectedItems(new Set());
      setSelectionMode(false);
    } catch (error) {
      console.error("Failed to remove items:", error);
      addToast({
        type: "error",
        title: "Couldn't remove items",
        message: "Please try again",
      });
    }
  }, [selectedItems, removeItem, addToast]);

  const toggleSelectionMode = useCallback(() => {
    setSelectionMode(prev => !prev);
    if (selectionMode) {
      setSelectedItems(new Set());
    }
  }, [selectionMode]);

  // Handle info menu actions
  const handleAnalytics = useCallback(() => {
    addToast({
      type: "info",
      title: "Coming soon",
      message: "Price analytics will be available soon",
    });
  }, [addToast]);

  const handleHowTo = useCallback(() => {
    addToast({
      type: "info",
      title: "How It Works",
      message: "Scan prices to verify and help the community!",
    });
  }, [addToast]);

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
    <main className="min-h-dvh bg-white text-zinc-950 pb-28">
      <div className="max-w-xl mx-auto">
        {/* Header - matches screenshot design */}
        <header className="sticky top-0 z-40 bg-white px-4 pt-4 pb-3 border-b border-zinc-100">
          {/* Top row: Favorites link, Trash, Info button */}
          <div className="flex items-center justify-between gap-3 mb-3">
            <button
              type="button"
              onClick={() => {
                // Navigate to favorites
                addToast({
                  type: "info",
                  title: "Coming soon",
                  message: "Favorites will be available soon",
                });
              }}
              className="text-emerald-600 font-medium text-base hover:text-emerald-700"
            >
              Favorites
            </button>

            <div className="flex items-center gap-2">
              {/* Trash icon - clears entire list */}
              <button
                type="button"
                onClick={handleClearBasket}
                disabled={basketItems.length === 0}
                className="size-10 rounded-full flex items-center justify-center text-emerald-500 hover:bg-emerald-50 disabled:opacity-30 disabled:cursor-not-allowed"
                aria-label="Clear basket"
              >
                <Trash2 className="size-6" strokeWidth={1.5} />
              </button>

              {/* Info button with menu */}
              <div className="relative">
                <InfoButton onClick={() => setShowInfoMenu(true)} />
                <InfoMenu
                  isOpen={showInfoMenu}
                  onClose={() => setShowInfoMenu(false)}
                  onAnalytics={handleAnalytics}
                  onHowTo={handleHowTo}
                />
              </div>
            </div>
          </div>

          {/* Second row: Basket title + Store selector */}
          <div className="flex items-center justify-between gap-3">
            <h1 className="text-3xl font-bold tracking-tight">Basket</h1>
            
            {/* Store Selector - Publix style button */}
            <StoreSelector
              stores={storeOptions}
              selectedId={currentStoreId ?? undefined}
              onSelect={(storeId) => {
                handleStoreChange(storeId);
                addToast({
                  type: "success",
                  title: `Viewing prices at ${storeOptions.find(s => s.id === storeId)?.chainName ?? "store"}`,
                });
              }}
              isLoading={stores === undefined}
            />
          </div>
        </header>

        {/* Content */}
        <div className="py-2">
          {/* Selection mode banner */}
          {selectionMode && (
            <div className="px-4 py-3 bg-emerald-50 border-b border-emerald-100 flex items-center justify-between">
              <span className="text-sm text-emerald-700">
                {selectedItems.size} selected
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectionMode(false);
                    setSelectedItems(new Set());
                  }}
                  className="px-3 py-1 text-sm text-zinc-600 hover:text-zinc-900"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  disabled={selectedItems.size === 0}
                  className="px-3 py-1 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          )}

          {/* All Stores Comparison View (expanded list) */}
          {showAllStores && basketItems.length > 0 && (
            <div className="px-4 py-4">
              <StoreComparisonView
                stores={storeTotals}
                currentStoreId={currentStoreId ?? undefined}
                onStoreSelect={handleStoreSelectFromComparison}
                isLoading={stores === undefined}
              />
            </div>
          )}

          {/* Substitution Banner - maintains trust */}
          {!showAllStores && (matchCounts.substituted > 0 || matchCounts.missing > 0) && (
            <div className="px-4 py-2">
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
            </div>
          )}

          {/* Loading State */}
          {isLoading && (
            <div className="divide-y divide-zinc-100">
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonBasketRow key={i} />
              ))}
            </div>
          )}

          {/* Empty State */}
          {isEmpty && (
            <div className="px-4 py-12 text-center">
              <div className="flex justify-center mb-4">
                <EmptyBasketIllustration />
              </div>
              <h3 className="font-semibold text-zinc-900 mb-1 text-lg">Your basket is empty</h3>
              <p className="text-sm text-zinc-500 mb-6">
                Add items to your basket by scanning or searching
              </p>
              <button
                type="button"
                onClick={() => setActiveTab("search")}
                className="inline-flex items-center justify-center px-6 py-2.5 bg-emerald-600 text-white text-sm font-semibold rounded-full hover:bg-emerald-700 transition-colors"
              >
                Start Shopping
              </button>
            </div>
          )}

          {/* Basket Items - swipe to delete */}
          {!isLoading && !isEmpty && (
            <div className="divide-y divide-zinc-100">
              {basketItems.map((item) => (
                <SwipeableRow
                  key={item.id}
                  onDelete={() => handleRemove(item.id)}
                >
                  <BasketItemRow
                    item={item}
                    showComparison={showCompare && !!compareStore}
                    onTap={handleItemTap}
                    selectionMode={selectionMode}
                    isSelected={selectedItems.has(item.id)}
                    onSelectionChange={handleSelectionChange}
                  />
                </SwipeableRow>
              ))}
            </div>
          )}

          {/* Total Summary (when not in all-stores view) */}
          {!showAllStores && basketItems.length > 0 && (
            <div className="px-4 py-4 border-t border-zinc-100">
              <BasketTotal
                totalCents={totals.current}
                itemCount={basketItems.length}
                storeName={currentStore?.name}
                savings={storeTotals.length > 1 
                  ? Math.max(0, storeTotals[storeTotals.length - 1]?.totalCents - totals.current)
                  : undefined
                }
              />
            </div>
          )}
        </div>
      </div>
      
      {/* Product Detail Sheet - opens on item tap instead of navigation */}
      <ProductDetailSheet
        item={detailItem}
        isOpen={detailItem !== null}
        onClose={() => setDetailItem(null)}
        onViewFullDetails={handleViewFullDetails}
        onUpdatePrice={(productId) => {
          setDetailItem(null);
          // Navigate to scan with product context
          setActiveTab("scan");
        }}
        onRemoveFromBasket={(itemId) => {
          handleRemove(itemId);
          setDetailItem(null);
        }}
        storeName={currentStore?.name}
      />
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
