"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { Authenticated, Unauthenticated, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";
import { useRouter } from "next/navigation";

// New UI components
import { SearchInput } from "./SearchInput";
import { SearchResultRow, SearchResultList, type SearchResultItem } from "./SearchResultRow";
import { QuickFilters, SortChip, type FilterChip } from "./QuickFilters";
import { SkeletonSearchRow } from "@/components/ui/skeleton";
import { StoreLensSwitcher, type Store } from "@/components/basket/StoreLensSwitcher";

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

// Mock basket state - will be replaced with Convex
function useBasketState() {
  const [basketItems, setBasketItems] = useState<Map<string, number>>(new Map());

  const getQuantity = useCallback((productId: string) => {
    return basketItems.get(productId) ?? 0;
  }, [basketItems]);

  const setQuantity = useCallback((productId: string, quantity: number) => {
    setBasketItems((prev) => {
      const next = new Map(prev);
      if (quantity <= 0) {
        next.delete(productId);
      } else {
        next.set(productId, quantity);
      }
      return next;
    });
  }, []);

  return { getQuantity, setQuantity };
}

function SearchContent() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [brand, setBrand] = useState<string | undefined>();
  const [sortBy, setSortBy] = useState<SortOption>("relevance");

  const { currentStoreId, setCurrent } = useLocalStoreIds();
  const stores = useQuery(api.stores.listStores, {});
  const [storeId, setStoreId] = useState<Id<"stores"> | null>(
    (currentStoreId as Id<"stores"> | null) ?? null
  );

  const { recentSearches, addRecentSearch, clearRecentSearches } = useRecentSearches();
  const { getQuantity, setQuantity } = useBasketState();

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

  // Search query
  const rawResults = useQuery(api.products.searchStoreProducts, {
    query: debouncedQuery,
    storeId: storeId ?? undefined,
    brand,
    limit: 50,
  });

  // Transform and sort results
  const results = useMemo(() => {
    if (!rawResults) return undefined;

    // Map store info
    const storeById = new Map((stores ?? []).map((s) => [s._id, s]));
    
    const mapped: SearchResultItem[] = rawResults.map((item) => {
      const store = storeById.get(item.storeId);
      return {
        ...item,
        _id: String(item._id),
        storeId: String(item.storeId),
        productId: String(item.productId),
        storeName: store?.name,
        chainName: store?.chainName,
      };
    });

    // Apply sorting
    if (sortBy === "relevance") return mapped;
    
    const sorted = [...mapped];
    if (sortBy === "price_asc") sorted.sort((a, b) => a.priceCents - b.priceCents);
    if (sortBy === "price_desc") sorted.sort((a, b) => b.priceCents - a.priceCents);
    return sorted;
  }, [rawResults, sortBy, stores]);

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

  // Convert stores to Store type for switcher
  const storesList: Store[] = useMemo(() => {
    return (stores ?? []).map((s) => ({
      id: s._id,
      name: s.name,
      chainName: s.chainName,
      chainSlug: s.chainSlug,
    }));
  }, [stores]);

  const currentStore = storesList.find((s) => s.id === storeId) ?? null;

  const handleStoreChange = (newStoreId: string | null) => {
    const id = (newStoreId as Id<"stores"> | null);
    setStoreId(id);
    setCurrent(id);
  };

  const handleScan = () => {
    router.push("/scan");
  };

  const handleFilterToggle = (filterId: string) => {
    if (filterId === "brand") {
      setBrand(undefined);
    }
  };

  const handleQuantityChange = (productId: string, quantity: number) => {
    setQuantity(productId, quantity);
  };

  const isLoading = rawResults === undefined;
  const hasResults = results && results.length > 0;
  const hasQuery = debouncedQuery.length > 0;

  return (
    <main className="min-h-dvh bg-zinc-50 text-zinc-950 pb-28">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <header className="sticky top-0 z-40 bg-zinc-50/95 backdrop-blur-sm px-4 pt-4 pb-2 border-b border-zinc-100">
          {/* Search Input */}
          <SearchInput
            value={query}
            onChange={setQuery}
            onScan={handleScan}
            recentSearches={recentSearches}
            onClearRecent={clearRecentSearches}
            isLoading={isLoading && hasQuery}
          />

          {/* Store Selector + Filters */}
          <div className="mt-3 flex items-center gap-2">
            <StoreLensSwitcher
              currentStore={currentStore}
              stores={storesList}
              onStoreChange={handleStoreChange}
              compact
            />
            
            <div className="flex-1" />
            
            <SortChip
              value={sortBy}
              options={SORT_OPTIONS}
              onChange={(v) => setSortBy(v as SortOption)}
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
                  : hasQuery
                    ? "No results found"
                    : "Start typing to search"}
            </p>

            {/* Brand filter dropdown (when brands available) */}
            {brands.length > 0 && (
              <select
                value={brand ?? ""}
                onChange={(e) => setBrand(e.target.value || undefined)}
                className="text-xs border border-zinc-200 rounded-lg px-2 py-1 bg-white"
                aria-label="Filter by brand"
              >
                <option value="">All brands</option>
                {brands.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            )}
          </div>

          {/* Loading State */}
          {isLoading && (
            <SearchResultList>
              {Array.from({ length: 5 }).map((_, i) => (
                <SkeletonSearchRow key={i} />
              ))}
            </SearchResultList>
          )}

          {/* Empty State */}
          {!isLoading && !hasResults && hasQuery && (
            <div className="text-center py-12">
              <div className="text-4xl mb-3">🔍</div>
              <h3 className="font-medium text-zinc-900 mb-1">No items found</h3>
              <p className="text-sm text-zinc-500">
                Try different words or check spelling
              </p>
            </div>
          )}

          {/* Results */}
          {!isLoading && hasResults && (
            <SearchResultList>
              {results.map((item) => (
                <SearchResultRow
                  key={item._id}
                  item={item}
                  basketQuantity={getQuantity(item.productId)}
                  onQuantityChange={handleQuantityChange}
                  showStore={!storeId}
                />
              ))}
            </SearchResultList>
          )}

          {/* Initial State */}
          {!isLoading && !hasQuery && (
            <div className="text-center py-12">
              <div className="text-4xl mb-3">🛒</div>
              <h3 className="font-medium text-zinc-900 mb-1">Search for products</h3>
              <p className="text-sm text-zinc-500">
                Type a product name, brand, or scan a barcode
              </p>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function SearchTab() {
  return (
    <>
      <Authenticated>
        <SearchContent />
      </Authenticated>

      <Unauthenticated>
        <main className="min-h-dvh bg-zinc-50 text-zinc-950 p-4 max-w-3xl mx-auto flex flex-col justify-center gap-3">
          <h1 className="text-xl font-semibold">You&apos;re signed out.</h1>
          <p className="text-sm text-gray-600">
            Sign in from the Profile tab to use Search.
          </p>
        </main>
      </Unauthenticated>
    </>
  );
}
