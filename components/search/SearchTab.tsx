"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { Authenticated, Unauthenticated, AuthLoading, useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useOwnerKey } from "@/lib/useOwnerKey";
import { useRouter } from "next/navigation";
import { Check, Plus, X } from "lucide-react";
import { cn } from "@/lib/utils";

// New UI components
import { SearchInput } from "./SearchInput";
import { CatalogSearchResultRow, CatalogSearchResultList, type CatalogSearchItem } from "./CatalogSearchResultRow";
import { QuickFilters, type FilterChip } from "./QuickFilters";
import { SkeletonSearchRow } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { ErrorBoundary, InlineError } from "@/components/ui/error";
import { BarcodeLookup } from "./BarcodeLookup";
import { useTabsIfAny } from "@/components/tabs/TabShell";
import { FilterDrawer, FilterTrigger, FilterSection, CheckboxFilter } from "@/components/ui/filter-drawer";
import { EmptySearchIllustration, SearchPromptIllustration } from "@/components/ui/illustrations";
import { Barcode } from "lucide-react";
import { ProductImage } from "@/components/ui/product-image";
import { normalizeBarcode } from "@/lib/barcodeUtils";
import { searchProductsForItem } from "@/lib/receipt/productMatcher";
import type { ProductSearchResult } from "@/lib/receipt/types";

type SortOption = "relevance" | "price_asc" | "price_desc";

const SORT_OPTIONS = [
  { value: "relevance", label: "Best match" },
  { value: "price_asc", label: "Price: Low to High" },
  { value: "price_desc", label: "Price: High to Low" },
];

// Local storage key for recent searches
const RECENT_SEARCHES_KEY = "oa_recent_searches";
const MAX_RECENT_SEARCHES = 10;

function useRecentSearches() {
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const stored = localStorage.getItem(RECENT_SEARCHES_KEY);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch {
      // ignore
    }
    return [];
  });

  const addRecentSearch = useCallback((query: string) => {
    const trimmed = query.trim();
    if (!trimmed) return;

    setRecentSearches((prev) => {
      const filtered = prev.filter((s) => s.toLowerCase() !== trimmed.toLowerCase());
      const updated = [trimmed, ...filtered].slice(0, MAX_RECENT_SEARCHES);
      try {
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // ignore
    }
  }, []);

  return { recentSearches, addRecentSearch, clearRecentSearches };
}

// Hook to get basket quantities for each product
function useBasketState(ownerKey: string | undefined, ready: boolean) {
  const addItem = useMutation(api.baskets.addItem);
  const updateQuantity = useMutation(api.baskets.updateQuantity);

  // Gate on `ready`: `ownerKey` is intentionally undefined when signed in.
  const basketData = useQuery(
    api.baskets.getBasketView,
    ready ? { ownerKey } : "skip"
  );

  // Build a map of productId -> { itemId, quantity }
  const basketMap = useMemo(() => {
    const map = new Map<string, { itemId: Id<"basketItems">; quantity: number }>();
    for (const line of basketData?.lines ?? []) {
      // The line.id is the basketItem id, we need productId
      // In the current schema, productId is what we search by
      // We'll match by name for now since we don't have productId in the line directly
      // Actually, let's use the itemId and match in a different way
      // For now, we'll use the line.id as the product key
      if (line.upc) {
        map.set(line.upc, { itemId: line.id, quantity: line.quantity });
      }
    }
    return map;
  }, [basketData]);

  const getQuantity = useCallback(
    (productId: string, upc?: string) => {
      // Try by UPC first
      if (upc) {
        const byUpc = basketMap.get(upc);
        if (byUpc) return byUpc.quantity;
      }
      return 0;
    },
    [basketMap]
  );

  const setQuantity = useCallback(
    async (productId: string, quantity: number, upc?: string) => {
      if (!ready) return;

      // Check if already in basket by UPC
      const existing = upc ? basketMap.get(upc) : undefined;

      if (existing) {
        // Update existing item
        await updateQuantity({
          itemId: existing.itemId,
          quantity,
          ownerKey,
        });
      } else if (quantity > 0) {
        // Add new item
        await addItem({
          ownerKey,
          productId: productId as Id<"products">,
          quantity,
        });
      }
    },
    [ready, ownerKey, basketMap, addItem, updateQuantity]
  );

  return { getQuantity, setQuantity, isLoading: basketData === undefined };
}

function SearchContent() {
  const router = useRouter();
  const { ownerKey, ready } = useOwnerKey();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [brand, setBrand] = useState<string | undefined>();
  const [sortBy, setSortBy] = useState<SortOption>("relevance");
  
  const tabs = useTabsIfAny();
  const [isLookingUp, setIsLookingUp] = useState(false);
  
  // Filter drawer state
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedBrands, setSelectedBrands] = useState<Set<string>>(new Set());

  const { recentSearches, addRecentSearch, clearRecentSearches } = useRecentSearches();
  const { getQuantity, setQuantity } = useBasketState(ownerKey, ready);
  
  // Products in the public databases, for the query they were searched with.
  const [listed, setListed] = useState<{ query: string; products: ProductSearchResult[]; failed?: boolean } | null>(null);
  /** Bumped by the retry button to search again for the same words. */
  const [listedRetry, setListedRetry] = useState(0);

  // Debounce search query
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = query.trim();
      setDebouncedQuery(trimmed);
      if (trimmed) {
        addRecentSearch(trimmed);
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, addRecentSearch]);

  // Store-agnostic search - searches all products in catalog
  const rawResults = useQuery(api.products.searchProductsCatalog, {
    query: debouncedQuery,
    brand,
    limit: 50,
  });
  
  // The public databases limit how often each person may search, so wait until
  // they've stopped typing.
  useEffect(() => {
    if (debouncedQuery.length < 3) return;
    let current = true;
    const timer = window.setTimeout(() => {
      searchProductsForItem(debouncedQuery).then(
        (products) => current && setListed({ query: debouncedQuery, products }),
        (err) => {
          console.error("[SearchTab] product search failed:", err);
          if (current) setListed({ query: debouncedQuery, products: [], failed: true });
        },
      );
    }, 600);
    return () => {
      current = false;
      window.clearTimeout(timer);
    };
  }, [debouncedQuery, listedRetry]);

  // Transform and sort results
  const results = useMemo(() => {
    if (!rawResults) return undefined;
    
    // Map to CatalogSearchItem format
    const mapped: CatalogSearchItem[] = rawResults.map((item) => ({
      _id: String(item._id),
      upc: item.upc,
      name: item.name,
      brand: item.brand,
      sizeText: item.sizeText,
      imageUrl: item.imageUrl,
      productType: item.productType,
      categories: item.categories,
      storeCount: item.storeCount,
      minPriceCents: item.minPriceCents,
      deal: item.deal,
      maxPriceCents: item.maxPriceCents,
      hasPriceData: item.hasPriceData,
    }));

    // Apply sorting
    if (sortBy === "relevance") return mapped;
    
    const sorted = [...mapped];
    if (sortBy === "price_asc") {
      sorted.sort((a, b) => (a.minPriceCents ?? Infinity) - (b.minPriceCents ?? Infinity));
    }
    if (sortBy === "price_desc") {
      sorted.sort((a, b) => (b.maxPriceCents ?? 0) - (a.maxPriceCents ?? 0));
    }
    return sorted;
  }, [rawResults, sortBy]);

  // Extract unique brands for filtering
  const brands = useMemo(() => {
    const set = new Set<string>();
    for (const item of rawResults ?? []) {
      if (item.brand) set.add(item.brand);
    }
    return Array.from(set).sort();
  }, [rawResults]);

  // Build quick filter chips
  const quickFilters: FilterChip[] = useMemo(() => {
    const filters: FilterChip[] = [];
    
    // Add brand filter if there are brands
    if (brand) {
      filters.push({
        id: "brand",
        label: brand,
        value: brand,
        active: true,
      });
    }

    return filters;
  }, [brand]);

  /** Where prices are added. */
  const goToScan = () => (tabs ? tabs.setActiveTab("scan") : router.push("/scan"));

  const handleFilterApply = () => {
    // Apply brand filter from selected brands
    if (selectedBrands.size === 1) {
      setBrand(Array.from(selectedBrands)[0]);
    } else if (selectedBrands.size === 0) {
      setBrand(undefined);
    }
    setIsFilterOpen(false);
  };

  const handleFilterReset = () => {
    setSelectedBrands(new Set());
    setBrand(undefined);
  };

  const handleBrandChange = (selected: string[]) => {
    setSelectedBrands(new Set(selected));
  };

  const activeFilterCount = (brand ? 1 : 0) + (sortBy !== "relevance" ? 1 : 0);

  const handleFilterToggle = (filterId: string) => {
    if (filterId === "brand") {
      setBrand(undefined);
      setSelectedBrands(new Set());
    }
  };

  const { addToast } = useToast();
  const addList = useMutation(api.baskets.addList);

  /** Puts the words themselves on the list, so any store's version counts. */
  const addAnyBrand = async () => {
    try {
      const { added, full } = await addList({ ownerKey, text: debouncedQuery });
      if (full) addToast({ type: "error", title: "Your basket is full", message: "Remove something to add more." });
      else if (added > 0) addToast({ type: "success", title: "Added to basket", message: "Compare it at every store there." });
    } catch (error) {
      console.error("Failed to add to basket:", error);
      addToast({ type: "error", title: "Couldn't update basket", message: "Please try again" });
    }
  };

  const handleQuantityChange = async (productId: string, quantity: number, upc: string) => {
    try {
      await setQuantity(productId, quantity, upc);
      if (quantity > 0 && getQuantity(productId, upc) === 0) {
        addToast({ type: "success", title: "Added to basket" });
      }
    } catch (error) {
      console.error("Failed to update basket:", error);
      addToast({
        type: "error",
        title: "Couldn't update basket",
        message: "Please try again",
      });
    }
  };

  const isLoading = rawResults === undefined;
  const hasResults = results && results.length > 0;
  const hasQuery = debouncedQuery.length > 0;
  const answer = listed?.query === debouncedQuery ? listed : null;
  const isSearchingListed = debouncedQuery.length >= 3 && !answer;
  const ours = new Set((rawResults ?? []).map((p) => normalizeBarcode(p.upc)));
  const more = (answer?.products ?? []).filter((p) => !ours.has(normalizeBarcode(p.upc))).slice(0, 30);

  return (
    <main className="min-h-dvh bg-[#F4EFE6] text-zinc-950 pb-28">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <header className="sticky top-0 z-40 bg-[#F4EFE6]/95 backdrop-blur-sm px-4 pt-4 pb-2 border-b border-black/10">
          {/* Search Input */}
          <SearchInput
            value={query}
            onChange={setQuery}
            onScan={() => setIsLookingUp(true)}
            recentSearches={recentSearches}
            onClearRecent={clearRecentSearches}
            isLoading={isLoading && hasQuery}
          />

          {/* Filters (store selector removed - search is now global) */}
          <div className="mt-3 flex items-center gap-2">
            <p className="text-xs text-zinc-500">
              Search products across all stores
            </p>
            
            <div className="flex-1" />
            
            <FilterTrigger
              onClick={() => setIsFilterOpen(true)}
              activeCount={activeFilterCount}
            />
          </div>

          {/* Active Filters */}
          {quickFilters.length > 0 && (
            <QuickFilters
              filters={quickFilters}
              onToggle={handleFilterToggle}
              onRemove={handleFilterToggle}
              showMoreButton={false}
              className="mt-2"
            />
          )}
        </header>

        {/* Content */}
        <div className="px-4 py-4">
          {/[a-z]{2}/i.test(debouncedQuery) && (
            <button
              type="button"
              onClick={() => void addAnyBrand()}
              className="mb-4 flex min-h-14 w-full items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-left hover:bg-zinc-50"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-zinc-900">Add “{debouncedQuery}” to your basket</span>
                <span className="block text-xs text-zinc-600">Any brand, compared at every store</span>
              </span>
              <Plus className="size-5 shrink-0 text-emerald-700" aria-hidden />
            </button>
          )}

          {/* Status */}
          <div className="mb-3 flex items-center justify-between">
            <p
              role="status"
              aria-live="polite"
              className="text-xs text-zinc-500"
            >
              {isLoading
                ? "Searching..."
                : hasResults
                  ? `${results.length} result${results.length === 1 ? "" : "s"}`
                  : hasQuery && isSearchingListed
                    ? "Searching every product database..."
                    : more.length > 0
                      ? `${more.length} product${more.length === 1 ? "" : "s"} without prices yet`
                    : hasQuery
                      ? "No results found"
                      : "Start typing to search"}
            </p>

            {/*
              Active-filter chip, not a second brand picker. An inline <select>
              used to live here writing straight to `brand`, which left the
              filter drawer's checkboxes showing something different from what
              was actually applied. The drawer is now the only way to set it.
            */}
            {brand && (
              <button
                type="button"
                onClick={handleFilterReset}
                className="flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                {brand}
                <X className="size-3" aria-hidden />
                <span className="sr-only">Clear brand filter</span>
              </button>
            )}
          </div>

          {/* Loading State */}
          {isLoading && (
            <CatalogSearchResultList>
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonSearchRow key={i} />
              ))}
            </CatalogSearchResultList>
          )}
          
          {/* Results */}
          {!isLoading && hasResults && (
            <CatalogSearchResultList>
              {results.map((item) => (
                <CatalogSearchResultRow
                  key={item._id}
                  item={item}
                  basketQuantity={getQuantity(item._id, item.upc)}
                  onQuantityChange={handleQuantityChange}
                  onTap={(tapped) => router.push(`/product/${tapped._id}`)}
                />
              ))}
            </CatalogSearchResultList>
          )}

          {/* Listed in a public database, but nobody has added a price */}
          {!isLoading && hasQuery && isSearchingListed && (
            <CatalogSearchResultList className={hasResults ? "mt-4" : undefined}>
              {Array.from({ length: hasResults ? 1 : 3 }).map((_, i) => (
                <SkeletonSearchRow key={i} />
              ))}
            </CatalogSearchResultList>
          )}
          {!isLoading && hasQuery && more.length > 0 && (
            <section aria-label="Products without prices" className={cn("space-y-2", hasResults && "mt-6")}>
              <h2 className="text-sm font-semibold text-zinc-900">{hasResults ? "More products" : "Products we found"}</h2>
              <p className="text-xs text-zinc-600">No prices yet. Scan one in a store to add its price.</p>
              {more.map((product) => (
                <div key={product.upc} className="bg-white rounded-xl border border-zinc-200 p-3 flex items-center gap-3">
                  <ProductImage src={product.imageUrl} alt="" size="sm" className="shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm text-zinc-900 line-clamp-2">{product.name}</p>
                    <p className="text-xs text-zinc-500 truncate">
                      {[product.brand, product.sizeText].filter(Boolean).join(" · ") || `Barcode ${product.upc}`}
                    </p>
                  </div>
                  <button
                    onClick={goToScan}
                    className="flex h-11 items-center gap-1 rounded-lg px-2 text-xs font-medium text-emerald-700 hover:bg-emerald-50 transition-colors"
                  >
                    <Barcode className="w-4 h-4" />
                    Scan
                  </button>
                </div>
              ))}
            </section>
          )}

          {answer?.failed && hasQuery && (
            <InlineError
              className="my-3"
              message="Couldn't reach the product databases."
              onRetry={() => {
                setListed(null);
                setListedRetry((n) => n + 1);
              }}
            />
          )}

          {/* Nothing of ours, and nothing listed anywhere */}
          {!isLoading && !hasResults && hasQuery && !isSearchingListed && more.length === 0 && !answer?.failed && (
            <div className="text-center py-12">
              <div className="flex justify-center mb-4">
                <EmptySearchIllustration />
              </div>
              <h3 className="font-medium text-zinc-900 mb-1">No items found</h3>
              <p className="text-sm text-zinc-500">
                Try different words or check spelling
              </p>
            </div>
          )}

          {/* Initial State */}
          {!isLoading && !hasQuery && (
            <div className="text-center py-12">
              <div className="flex justify-center mb-4">
                <SearchPromptIllustration />
              </div>
              <h3 className="font-medium text-zinc-900 mb-1">Search for products</h3>
              <p className="text-sm text-zinc-500">
                Type a product name, brand, or scan a barcode
              </p>
            </div>
          )}
        </div>
      </div>

      {isLookingUp && (!tabs || tabs.activeTab === "search") && (
        <BarcodeLookup
          onClose={() => setIsLookingUp(false)}
          onFound={(product) => {
            setIsLookingUp(false);
            if (product.id) router.push(`/product/${product.id}`);
            else setQuery(product.upc);
          }}
        />
      )}

      {/* Filter Drawer */}
      <FilterDrawer
        open={isFilterOpen}
        onClose={() => setIsFilterOpen(false)}
        onApply={handleFilterApply}
        onReset={handleFilterReset}
        title="Filters"
        activeCount={activeFilterCount}
      >
        {brands.length > 0 && (
          <FilterSection title="Brand" defaultOpen>
            <CheckboxFilter
              options={brands.map((b) => ({
                id: b,
                label: b,
              }))}
              selected={Array.from(selectedBrands)}
              onChange={handleBrandChange}
            />
          </FilterSection>
        )}
        
        <FilterSection title="Sort By" defaultOpen>
          <div className="space-y-2">
            {SORT_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setSortBy(option.value as SortOption)}
                className={cn(
                  "w-full flex items-center justify-between p-3 rounded-xl transition-colors",
                  sortBy === option.value
                    ? "bg-emerald-50 text-emerald-700"
                    : "hover:bg-zinc-50"
                )}
              >
                <span>{option.label}</span>
                {sortBy === option.value && (
                  <Check className="size-4 text-emerald-500" />
                )}
              </button>
            ))}
          </div>
        </FilterSection>
      </FilterDrawer>
    </main>
  );
}

function AuthLoadingState() {
  return (
    <main className="min-h-dvh bg-[#F4EFE6] text-zinc-950 pb-28">
      <div className="max-w-3xl mx-auto">
        {/* Header skeleton */}
        <header className="sticky top-0 z-40 bg-[#F4EFE6]/95 backdrop-blur-sm px-4 pt-4 pb-2 border-b border-black/10">
          <div className="h-12 bg-zinc-200 rounded-xl animate-pulse" />
          <div className="mt-3 flex items-center gap-2">
            <div className="h-8 w-32 bg-zinc-200 rounded-lg animate-pulse" />
            <div className="flex-1" />
            <div className="h-8 w-20 bg-zinc-200 rounded-lg animate-pulse" />
          </div>
        </header>
        <div className="px-4 py-4 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <SkeletonSearchRow key={i} />
          ))}
        </div>
      </div>
    </main>
  );
}

export default function SearchTab() {
  return (
    <ErrorBoundary>
      <Authenticated>
        <SearchContent />
      </Authenticated>

      <Unauthenticated>
        <main className="min-h-dvh bg-[#F4EFE6] text-zinc-950 p-4 max-w-3xl mx-auto flex flex-col justify-center gap-3">
          <h1 className="text-xl font-semibold">You&apos;re signed out.</h1>
          <p className="text-sm text-gray-600">
            Sign in from the Profile tab to use Search.
          </p>
        </main>
      </Unauthenticated>

      {/* Show loading state while Convex/Clerk determine auth status */}
      <AuthLoading>
        <AuthLoadingState />
      </AuthLoading>
    </ErrorBoundary>
  );
}
