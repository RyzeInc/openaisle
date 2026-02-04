"use client";

import { useEffect, useMemo, useState, useCallback, useRef } from "react";
import Image from "next/image";
import { Authenticated, Unauthenticated, AuthLoading, useQuery, useMutation, useAction } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useLocalStoreIds } from "@/lib/useLocalStoreIds";
import { useOwnerKey } from "@/lib/useOwnerKey";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

// New UI components
import { SearchInput } from "./SearchInput";
import { SearchResultRow, SearchResultList, type SearchResultItem } from "./SearchResultRow";
import { QuickFilters, type FilterChip } from "./QuickFilters";
import { SkeletonSearchRow } from "@/components/ui/skeleton";
import { StoreLensSwitcher, type Store } from "@/components/basket/StoreLensSwitcher";
import { useToast } from "@/components/ui/toast";
import { ErrorBoundary } from "@/components/ui/error";
import { VoiceInputOverlay } from "@/components/ui/voice-input";
import { FilterDrawer, FilterTrigger, FilterSection, CheckboxFilter } from "@/components/ui/filter-drawer";
import { EmptySearchIllustration, SearchPromptIllustration } from "@/components/ui/illustrations";
import { Barcode } from "lucide-react";

// OFF search result type (matches what Convex action returns)
interface OFFSearchProduct {
  code: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  quantity?: string;
  image_front_small_url?: string;
  image_front_thumb_url?: string;
  categories_tags?: string[];
}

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
function useBasketState(ownerKey: string | null) {
  const addItem = useMutation(api.baskets.addItem);
  const updateQuantity = useMutation(api.baskets.updateQuantity);

  // Fetch current basket to get quantities
  const basketData = useQuery(
    api.baskets.getBasketView,
    ownerKey ? { ownerKey } : "skip"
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
      if (!ownerKey) return;

      // Check if already in basket by UPC
      const existing = upc ? basketMap.get(upc) : undefined;

      if (existing) {
        // Update existing item
        await updateQuantity({
          itemId: existing.itemId,
          quantity,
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
    [ownerKey, basketMap, addItem, updateQuantity]
  );

  return { getQuantity, setQuantity, isLoading: basketData === undefined };
}

function SearchContent() {
  const router = useRouter();
  const ownerKey = useOwnerKey();
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [brand, setBrand] = useState<string | undefined>();
  const [sortBy, setSortBy] = useState<SortOption>("relevance");
  
  // Voice input state
  const [isVoiceOpen, setIsVoiceOpen] = useState(false);
  
  // Filter drawer state
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedBrands, setSelectedBrands] = useState<Set<string>>(new Set());

  const { currentStoreId, setCurrent } = useLocalStoreIds();
  const stores = useQuery(api.stores.listVisibleStoreLocations, {});
  const [storeId, setStoreId] = useState<Id<"stores"> | null>(
    (currentStoreId as Id<"stores"> | null) ?? null
  );

  const { recentSearches, addRecentSearch, clearRecentSearches } = useRecentSearches();
  const { getQuantity, setQuantity } = useBasketState(ownerKey);
  
  // OFF discovery search - uses Convex action (runs on Convex servers)
  const searchProductsAction = useAction(api.offApi.searchProducts);
  const [offResults, setOffResults] = useState<OFFSearchProduct[]>([]);
  const [offSearching, setOffSearching] = useState(false);
  const offSearchIdRef = useRef(0); // Track search ID to avoid race conditions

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

  // Search query - local store products
  const rawResults = useQuery(api.products.searchStoreProducts, {
    query: debouncedQuery,
    storeId: storeId ?? undefined,
    brand,
    limit: 50,
  });
  
  // Detect if query looks like a barcode (8-14 digits) - reserved for future use
  // const isBarcode = (q: string) => /^\d{8,14}$/.test(q.trim());
  
  // OFF discovery search - triggers when local results are empty
  // Uses Convex action so it works from anywhere (phone, desktop, etc.)
  useEffect(() => {
    // Early return conditions
    if (!debouncedQuery) {
      // Use callback to avoid setState in effect warning
      queueMicrotask(() => {
        setOffResults([]);
        setOffSearching(false);
      });
      return;
    }
    
    // Only search OFF if local results are loaded and empty
    if (rawResults === undefined) return; // Still loading local
    if (rawResults.length > 0) {
      // Don't set state here - let separate effect handle clearing OFF results
      return;
    }
    
    // Track this search to avoid race conditions
    const searchId = ++offSearchIdRef.current;
    queueMicrotask(() => setOffSearching(true));
    
    // Use Convex action - runs on Convex servers, not local machine
    searchProductsAction({ query: debouncedQuery, pageSize: 20 })
      .then((data) => {
        // Only update if this is still the current search
        if (searchId !== offSearchIdRef.current) return;
        
        if (data.success && data.products) {
          // For barcode searches, the action handles both barcode and text
          setOffResults(data.products as OFFSearchProduct[]);
        } else {
          setOffResults([]);
        }
      })
      .catch(err => {
        if (searchId !== offSearchIdRef.current) return;
        console.error('[SearchTab] OFF search error:', err);
        setOffResults([]);
      })
      .finally(() => {
        if (searchId === offSearchIdRef.current) {
          setOffSearching(false);
        }
      });
  }, [debouncedQuery, rawResults, searchProductsAction]);

  // Separate effect to handle clearing OFF results when local results exist
  useEffect(() => {
    if (rawResults && rawResults.length > 0) {
      // Use callback to avoid setState in effect warning
      queueMicrotask(() => {
        setOffResults([]);
      });
    }
  }, [rawResults]);

  // Separate effect to clear OFF results when query is empty
  useEffect(() => {
    if (!debouncedQuery) {
      // Use callback to avoid setState in effect warning
      queueMicrotask(() => {
        setOffResults([]);
        setOffSearching(false);
      });
    }
  }, [debouncedQuery]);

  // Transform and sort results
  const results = useMemo(() => {
    if (!rawResults) return undefined;

    // Map store info - add type annotation
    type StoreInfo = { _id: string; name?: string; chainName?: string };
    const storeById = new Map<string, StoreInfo>((stores ?? []).map((s: StoreInfo) => [s._id, s]));
    
    // Type for raw results from searchStoreProducts
    type RawItem = {
      _id: unknown;
      storeId: string;
      productId: unknown;
      upc: string;
      name: string;
      brand?: string;
      sizeText?: string;
      priceCents: number;
      priceBasis?: string;
      unitPriceCents?: number;
      unitBasis?: string;
      priceType?: "total" | "unit";
      unit?: string;
      unitQuantity?: number;
      sizeMin?: number;
      sizeMax?: number;
      sizeUnit?: string;
      promotionText?: string;
      promotionEffectiveCents?: number;
      isStoreBrand?: boolean;
      observedAt: number;
      updatedAt: number;
    };
    
    const mapped: SearchResultItem[] = (rawResults as RawItem[]).map((item: RawItem) => {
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

  // Convert stores to Store type for switcher - filter to only visible locations
  type StoreListItem = { _id: string; name: string; chainName: string; chainSlug: string; kind: string; hidden?: boolean };
  const storesList: Store[] = useMemo(() => {
    return (stores ?? [])
      .filter((s: StoreListItem) => s.kind === "location" && s.hidden !== true)
      .map((s: StoreListItem) => ({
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

  const handleVoiceResult = (text: string) => {
    setQuery(text);
    setIsVoiceOpen(false);
  };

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
  const hasOffResults = offResults.length > 0;
  const showOffResults = !isLoading && !hasResults && hasQuery && (hasOffResults || offSearching);

  return (
    <main className="min-h-dvh bg-[#F4EFE6] text-zinc-950 pb-28">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <header className="sticky top-0 z-40 bg-[#F4EFE6]/95 backdrop-blur-sm px-4 pt-4 pb-2 border-b border-black/10">
          {/* Search Input */}
          <SearchInput
            value={query}
            onChange={setQuery}
            onScan={handleScan}
            onVoice={() => setIsVoiceOpen(true)}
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
                  : showOffResults
                    ? offSearching 
                      ? "Searching product database..." 
                      : `${offResults.length} product${offResults.length === 1 ? "" : "s"} found - scan to add prices`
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
          
          {/* OFF Searching State */}
          {!isLoading && !hasResults && hasQuery && offSearching && (
            <SearchResultList>
              {Array.from({ length: 3 }).map((_, i) => (
                <SkeletonSearchRow key={i} />
              ))}
            </SearchResultList>
          )}
          
          {/* OFF Discovery Results - products found in Open Food Facts */}
          {showOffResults && !offSearching && hasOffResults && (
            <div className="space-y-3">
              <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-sm">
                <p className="text-amber-800 font-medium">📦 Products found in Open Food Facts</p>
                <p className="text-amber-600 text-xs mt-1">
                  These products don&apos;t have prices at your selected store yet. Scan them in-store to add prices!
                </p>
              </div>
              
              <div className="space-y-2">
                {offResults.map((product) => (
                  <div 
                    key={product.code}
                    className="bg-white rounded-xl border border-zinc-200 p-3 flex items-center gap-3"
                  >
                    {/* Product Image */}
                    {product.image_front_small_url ? (
                      <Image
                        src={product.image_front_small_url}
                        alt="Product image"
                        width={56}
                        height={56}
                        className="object-contain rounded-lg bg-zinc-50"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-lg bg-zinc-100 flex items-center justify-center">
                        <Barcode className="w-6 h-6 text-zinc-400" />
                      </div>
                    )}
                    
                    {/* Product Info */}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm text-zinc-900 truncate">
                        {product.product_name || product.product_name_en || "Unknown Product"}
                      </p>
                      {product.brands && (
                        <p className="text-xs text-zinc-500 truncate">{product.brands}</p>
                      )}
                      {product.quantity && (
                        <p className="text-xs text-zinc-400">{product.quantity}</p>
                      )}
                      <p className="text-xs text-zinc-400 font-mono mt-0.5">{product.code}</p>
                    </div>
                    
                    {/* Scan prompt */}
                    <button
                      onClick={() => router.push("/scan")}
                      className="flex items-center gap-1 text-xs text-emerald-600 hover:text-emerald-700 font-medium px-2 py-1 rounded-lg hover:bg-emerald-50 transition-colors"
                    >
                      <Barcode className="w-4 h-4" />
                      Scan
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Empty State - no local AND no OFF results */}
          {!isLoading && !hasResults && hasQuery && !showOffResults && (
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

          {/* Results */}
          {!isLoading && hasResults && (
            <SearchResultList>
              {results.map((item) => (
                <SearchResultRow
                  key={item._id}
                  item={item}
                  basketQuantity={getQuantity(item.productId, item.upc)}
                  onQuantityChange={handleQuantityChange}
                  showStore={!storeId}
                />
              ))}
            </SearchResultList>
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

      {/* Voice Input Overlay */}
      <VoiceInputOverlay
        isOpen={isVoiceOpen}
        onClose={() => setIsVoiceOpen(false)}
        onResult={handleVoiceResult}
      />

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
