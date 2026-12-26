"use client";

import React, { useMemo, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

import { cn } from "@/lib/utils";
import { useOwnerKey } from "@/lib/useOwnerKey";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";
import { useUserLocation } from "@/lib/useUserLocation";
import { calculateDistance } from "@/lib/geo";
import { useToast } from "@/components/ui/toast";

// New UI components
import { type Store } from "./StoreLensSwitcher";
import type { Promotion } from "@/lib/deal";
import { BasketItemRow, type BasketItem } from "./BasketItemRow";
import { StoreComparisonView, type StoreTotal } from "./StoreComparisonView";
import { StoreCompareChips, SubstitutionBanner, BasketTotal } from "./StoreCompareChips";
import { StoreSelector, type StoreOption } from "./StoreSelector";
import { InfoMenu, InfoButton } from "./InfoMenu";
import { ProductDetailSheet } from "./ProductDetailSheet";
import { CheckoutSummary } from "@/components/checkout/CheckoutSummary";
import { BarcodeRule } from "@/components/landing/illustrations";
import { SwipeableRow } from "@/components/ui/swipeable-row";
import { SkeletonBasketRow } from "@/components/ui/skeleton";
import { ErrorBoundary } from "@/components/ui/error";
import { useTabs } from "@/components/tabs/TabShell";
import { EmptyBasketIllustration } from "@/components/ui/illustrations";
import type { MatchType } from "@/components/ui/match-badge";
import type { VerificationLevel } from "@/components/ui/verification-badge";
import { Trash2, ChevronDown, X } from "lucide-react";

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
  const { ownerKey, ready } = useOwnerKey();
  const { currentStoreId, setCurrent } = useLocalStoreIds();
  const { addToast } = useToast();
  const { setActiveTab } = useTabs();
  
  const router = useRouter();
  const userLocation = useUserLocation();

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

  // Checkout review
  const [showCheckout, setShowCheckout] = useState(false);

  // Confirm-before-clear (replaces window.confirm)
  const [confirmClear, setConfirmClear] = useState(false);

  // Mutations
  const updateQuantity = useMutation(api.baskets.updateQuantity);
  const removeItem = useMutation(api.baskets.removeItem);
  const clearBasket = useMutation(api.baskets.clearBasket);

  // Fetch stores from Convex (only visible locations)
  const stores = useQuery(api.stores.listVisibleStoreLocations, {});
  
  // Fetch detailed basket data with full price info
  // Gate on `ready`, not on `ownerKey`: when signed in `ownerKey` is undefined
  // by design (the server derives identity), so keying the guard off it would
  // skip these queries forever.
  const basketData = useQuery(
    api.baskets.getDetailedBasketView,
    ready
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
    ready ? { ownerKey } : "skip"
  );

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
      currentPriceBasis?: string | null;
      promotionText?: string | null;
      promotionEffectiveCents?: number | null;
      promotion?: Promotion | null;
      comparePriceCents?: number;
      currentObservedAt?: number;
      updatedAt?: number;
      matchType?: MatchType;
      imageUrl?: string;
      verificationLevel?: VerificationLevel;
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
        currentPriceBasis: line.currentPriceBasis ?? undefined,
        promotionText: line.promotionText ?? undefined,
        promotionEffectiveCents: line.promotionEffectiveCents ?? undefined,
        promotion: line.promotion ?? undefined,
        comparePriceCents: line.comparePriceCents ?? undefined,
        observedAt: line.currentObservedAt ?? line.updatedAt,
        matchType: line.matchType,
        imageUrl: line.imageUrl ?? undefined,
        verificationLevel: line.verificationLevel ?? "initial" as VerificationLevel,
      }));
    }

    return [];
  }, [basketData]);
  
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

  // Where each store sits relative to the shopper, for the comparison list.
  // Undefined when location is unavailable — the views omit distance entirely
  // rather than claiming every store is 0 ft away.
  const storeCoords = useMemo(() => {
    const byId = new Map<string, { lat?: number; lng?: number }>();
    for (const s of (stores ?? []) as Array<{ _id: string; lat?: number; lng?: number }>) {
      byId.set(String(s._id), { lat: s.lat, lng: s.lng });
    }
    return byId;
  }, [stores]);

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
    }) => {
      const coords = storeCoords.get(String(store.storeId));
      const distance =
        userLocation && coords?.lat != null && coords?.lng != null
          ? calculateDistance(userLocation.lat, userLocation.lng, coords.lat, coords.lng)
          : undefined;

      return {
        storeId: String(store.storeId),
        storeName: store.storeName,
        chainName: store.chainName,
        chainSlug: store.chainSlug,
        totalCents: store.totalCents,
        itemCount: store.itemCount,
        availableCount: store.availableCount,
        substitutedCount: store.substitutedCount,
        unavailableCount: store.unavailableCount,
        distance,
      };
    });
  }, [basketStoreTotals, storeCoords, userLocation]);

  // Handlers
  const handleStoreChange = useCallback((storeId: string | null) => {
    setCurrent(storeId);
  }, [setCurrent]);

  const handleCompareChange = useCallback((storeId: string | null) => {
    setCompareStoreId(storeId);
    setShowCompare(!!storeId);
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
        ownerKey,
      });
    } catch (error) {
      console.error("Failed to update quantity:", error);
      addToast({
        type: "error",
        title: "Couldn't update quantity",
        message: "Please try again",
      });
    }
  }, [updateQuantity, ownerKey, addToast]);

  const handleRemove = useCallback(async (itemId: string) => {
    try {
      await removeItem({
        itemId: itemId as Id<"basketItems">,
        ownerKey,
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
  }, [removeItem, ownerKey, addToast]);

  const handleClearBasket = useCallback(async () => {
    if (!ready) return;
    setConfirmClear(false);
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
  }, [ready, ownerKey, clearBasket, addToast]);

  // Handle item tap - open product detail sheet (no navigation!)
  const handleItemTap = useCallback((itemId: string) => {
    const item = basketItems.find(i => i.id === itemId);
    if (item) {
      setDetailItem(item);
    }
  }, [basketItems]);
  
  // Handle view full details - only for when user really wants to navigate
  const handleViewFullDetails = useCallback((productId: string) => {
    router.push(`/product/${productId}`);
  }, [router]);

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
        await removeItem({ itemId: itemId as Id<"basketItems">, ownerKey });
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
  }, [selectedItems, removeItem, ownerKey, addToast]);

  const toggleSelectionMode = useCallback(() => {
    setSelectionMode(prev => !prev);
    if (selectionMode) {
      setSelectedItems(new Set());
    }
  }, [selectionMode]);

  // Info menu actions. Price analytics live on the market page — link there
  // rather than promising a feature that doesn't exist in the basket.
  const handleAnalytics = useCallback(() => {
    setShowInfoMenu(false);
    router.push("/market");
  }, [router]);

  const handleHowTo = useCallback(() => {
    setShowInfoMenu(false);
    router.push("/about");
  }, [router]);

  /**
   * Gap between the cheapest store and the most expensive one that actually
   * has the basket. This is the number the whole tab exists to surface, so it
   * gets stated plainly rather than left for the reader to derive from chips.
   */
  const cheapestSaving = useMemo(() => {
    if (storeTotals.length < 2) return 0;
    const totals = storeTotals.map((s) => s.totalCents);
    return Math.max(...totals) - Math.min(...totals);
  }, [storeTotals]);

  // Shape basket lines for the checkout review sheet.
  const checkoutItems = useMemo(
    () =>
      basketItems.map((item) => ({
        id: item.id,
        name: item.name,
        brand: item.brand,
        quantity: item.quantity,
        priceCents: item.currentPriceCents ?? 0,
        imageUrl: item.imageUrl,
        isSubstituted: item.matchType === "substitute",
      })),
    [basketItems]
  );

  /** Plain-text list for pasting into notes or a message. */
  const handleCopyList = useCallback(async () => {
    const lines = basketItems.map((item) => {
      const price =
        item.currentPriceCents != null
          ? ` — $${((item.currentPriceCents * item.quantity) / 100).toFixed(2)}`
          : "";
      return `${item.quantity}× ${item.name}${price}`;
    });
    const text = [
      currentStore?.name ? `Shopping list — ${currentStore.name}` : "Shopping list",
      ...lines,
      `Total: $${(totals.current / 100).toFixed(2)}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(text);
      addToast({ type: "success", title: "List copied" });
    } catch {
      addToast({
        type: "error",
        title: "Couldn't copy",
        message: "Your browser blocked clipboard access.",
      });
    }
  }, [basketItems, currentStore, totals.current, addToast]);

  const isLoading = stores === undefined || (ready && basketData === undefined);
  const isEmpty = !isLoading && basketItems.length === 0;

  return (
    <main className="min-h-dvh bg-white text-zinc-950 pb-28">
      <div className="max-w-xl mx-auto">
        {/* Header - matches screenshot design */}
        <header className="sticky top-0 z-40 bg-white px-4 pt-4 pb-3 border-b border-zinc-100">
          {/* Top row: multi-select entry, Trash, Info button */}
          <div className="flex items-center justify-between gap-3 mb-3">
            <button
              type="button"
              onClick={toggleSelectionMode}
              disabled={basketItems.length === 0}
              className="text-emerald-600 font-medium text-base hover:text-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {selectionMode ? "Done" : "Select"}
            </button>

            <div className="flex items-center gap-2">
              {/* Trash icon - clears entire list */}
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                disabled={basketItems.length === 0}
                className="size-11 rounded-full flex items-center justify-center text-emerald-500 hover:bg-emerald-50 disabled:opacity-30 disabled:cursor-not-allowed"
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

          {/*
            Cross-store totals — the reason the basket exists. Chips give the
            at-a-glance answer; the toggle opens the ranked breakdown.
          */}
          {!selectionMode && basketItems.length > 0 && (
            <div className="px-4 pt-3 pb-1">
              <div className="mb-2 flex items-baseline justify-between">
                <p className="tag-label text-zinc-400">Same basket, every store</p>
                {/* Suppressed while expanded — the ranked list below states
                    the same spread, and printing it twice reads as noise. */}
                {cheapestSaving > 0 && !showAllStores && (
                  <p className="text-xs text-emerald-600">
                    Save up to{" "}
                    <span className="price-figure">
                      ${(cheapestSaving / 100).toFixed(2)}
                    </span>
                  </p>
                )}
              </div>

              <StoreCompareChips
                stores={storeTotals}
                selectedStoreId={currentStoreId ?? undefined}
                onSelect={handleStoreSelectFromComparison}
                isLoading={basketStoreTotals === undefined}
              />

              <button
                type="button"
                onClick={() => setShowAllStores((v) => !v)}
                aria-expanded={showAllStores}
                className="mt-2 flex w-full items-center justify-center gap-1 rounded-xl border border-zinc-200 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 transition-colors"
              >
                {showAllStores
                  ? "Hide store comparison"
                  : storeTotals.length > 0
                    ? `Compare all ${storeTotals.length} stores`
                    : "Compare stores"}
                <ChevronDown
                  className={cn(
                    "size-4 transition-transform",
                    showAllStores && "rotate-180"
                  )}
                />
              </button>
            </div>
          )}

          {/* All Stores Comparison View (expanded list) */}
          {showAllStores && basketItems.length > 0 && (
            <div className="px-4 py-4">
              <StoreComparisonView
                stores={storeTotals}
                currentStoreId={currentStoreId ?? undefined}
                onStoreSelect={handleStoreSelectFromComparison}
                isLoading={basketStoreTotals === undefined}
              />
            </div>
          )}

          {/* Substitution Banner - maintains trust */}
          {!showAllStores && (matchCounts.substituted > 0 || matchCounts.missing > 0) && (
            <div className="px-4 py-2">
              <SubstitutionBanner
                substitutedCount={matchCounts.substituted}
                unavailableCount={matchCounts.missing}
                onReviewSubstitutions={() => setShowAllStores(true)}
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
                  deleteLabel={item.name}
                >
                  <BasketItemRow
                    item={item}
                    showComparison={showCompare && !!compareStore}
                    onTap={handleItemTap}
                    onQuantityChange={handleQuantityChange}
                    onRemove={handleRemove}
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
            <div className="px-4 py-4 border-t border-zinc-100 space-y-3">
              <BasketTotal
                totalCents={totals.current}
                itemCount={basketItems.length}
                storeName={currentStore?.name}
                savings={storeTotals.length > 1
                  ? Math.max(0, storeTotals[storeTotals.length - 1]?.totalCents - totals.current)
                  : undefined
                }
              />

              <button
                type="button"
                onClick={() => setShowCheckout(true)}
                className="w-full rounded-full bg-emerald-600 py-3 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                Review shopping list
              </button>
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

      {/* Shopping-list review — the "what am I actually buying" step */}
      {showCheckout && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/40"
            onClick={() => setShowCheckout(false)}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Review shopping list"
            className="fixed inset-x-0 bottom-0 z-50 max-h-[88vh] overflow-y-auto rounded-t-3xl bg-white pb-[calc(24px+env(safe-area-inset-bottom))]"
          >
            {/* The shelf tag's amber rail — marks this as a printed record */}
            <div
              aria-hidden
              className="sticky top-0 z-20 h-1.5 bg-[var(--oa-amber)]"
            />

            <div className="sticky top-1.5 z-10 flex items-start justify-between border-b border-zinc-100 bg-white px-4 py-3">
              <div>
                <p className="tag-label text-zinc-400">Shopping list</p>
                <h2 className="mt-0.5 text-lg font-semibold leading-tight">
                  {currentStore?.chainName ?? currentStore?.name ?? "Your basket"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCheckout(false)}
                aria-label="Close"
                className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="p-4">
              <CheckoutSummary
                items={checkoutItems}
                store={
                  currentStore
                    ? {
                        id: currentStore.id,
                        name: currentStore.chainName
                          ? `${currentStore.chainName} — ${currentStore.name}`
                          : currentStore.name,
                        address:
                          storeOptions.find((s) => s.id === currentStore.id)?.address ?? "",
                        distance: storeTotals.find((s) => s.storeId === currentStore.id)
                          ?.distance,
                      }
                    : undefined
                }
                subtotalCents={totals.current}
                estimatedTotalCents={totals.current}
                onChangeStore={() => {
                  setShowCheckout(false);
                  setShowAllStores(true);
                }}
                onCopyList={handleCopyList}
              />

              {/* Closes the receipt the way a real one ends. */}
              <BarcodeRule className="mt-6 h-5 w-full text-zinc-300" />
            </div>
          </div>
        </>
      )}

      {/* Clear-basket confirmation (replaces the native confirm dialog) */}
      {confirmClear && (
        <>
          <div
            className="fixed inset-0 z-50 bg-black/40"
            onClick={() => setConfirmClear(false)}
            aria-hidden
          />
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="clear-basket-title"
            className="fixed left-1/2 top-1/2 z-50 w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-5 shadow-xl"
          >
            <h2 id="clear-basket-title" className="text-base font-semibold text-zinc-900">
              Clear your basket?
            </h2>
            <p className="mt-1.5 text-sm text-zinc-500">
              This removes all {basketItems.length} item
              {basketItems.length === 1 ? "" : "s"}. It can&apos;t be undone.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="flex-1 rounded-xl border border-zinc-200 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
              >
                Keep it
              </button>
              <button
                type="button"
                onClick={handleClearBasket}
                className="flex-1 rounded-xl bg-red-500 py-2.5 text-sm font-semibold text-white hover:bg-red-600"
              >
                Clear basket
              </button>
            </div>
          </div>
        </>
      )}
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
