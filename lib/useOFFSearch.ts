/**
 * Hooks for Open Food Facts Search and Suggestions
 *
 * These hooks provide easy access to OFF search functionality,
 * falling back to local search when products are in our database.
 */

import { useState, useCallback, useEffect, useRef } from "react";
import type { OFFSearchParams, OFFProduct, TaxonomyType } from "./openFoodFacts";

// ============================================
// TYPES
// ============================================

export interface OFFSearchResult {
  code: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  quantity?: string;
  image_front_small_url?: string;
  image_front_thumb_url?: string;
  categories_tags?: string[];
  nutriscore_grade?: string;
  nova_group?: number;
  countries_tags?: string[];
}

export interface SearchResponse {
  success: boolean;
  count?: number;
  page?: number;
  page_count?: number;
  page_size?: number;
  products?: OFFSearchResult[];
  error?: string;
}

export interface SuggestResponse {
  success: boolean;
  tagtype?: string;
  term?: string;
  suggestions?: string[];
  error?: string;
}

// ============================================
// OFF SEARCH HOOK
// ============================================

interface UseOFFSearchOptions {
  /** Initial search terms */
  initialQuery?: string;
  /** Filter by category tag (e.g., "en:beverages") */
  categoryTag?: string;
  /** Filter by brand */
  brandTag?: string;
  /** Filter by nutrition grade (a-e) */
  nutritionGrade?: "a" | "b" | "c" | "d" | "e";
  /** Filter by NOVA group (1-4) */
  novaGroup?: 1 | 2 | 3 | 4;
  /** Number of results per page */
  pageSize?: number;
  /** Sort order */
  sortBy?: OFFSearchParams["sort_by"];
  /** Custom fields to fetch */
  fields?: string;
  /** Auto-fetch on mount */
  autoFetch?: boolean;
}

export interface UseOFFSearchReturn {
  /** Search results */
  results: OFFSearchResult[];
  /** Loading state */
  isLoading: boolean;
  /** Error message if any */
  error: string | null;
  /** Total count of matching products */
  totalCount: number;
  /** Current page */
  page: number;
  /** Total pages */
  totalPages: number;
  /** Whether there are more results */
  hasMore: boolean;
  /** Search for products */
  search: (query: string) => Promise<void>;
  /** Load next page */
  loadMore: () => Promise<void>;
  /** Reset search state */
  reset: () => void;
  /** Set category filter */
  setCategory: (category: string | undefined) => void;
  /** Set brand filter */
  setBrand: (brand: string | undefined) => void;
  /** Current category filter */
  category: string | undefined;
  /** Current brand filter */
  brand: string | undefined;
}

export function useOFFSearch(options: UseOFFSearchOptions = {}): UseOFFSearchReturn {
  const {
    initialQuery = "",
    categoryTag,
    brandTag,
    nutritionGrade,
    novaGroup,
    pageSize = 24,
    sortBy = "popularity",
    fields,
    autoFetch = false,
  } = options;

  const [results, setResults] = useState<OFFSearchResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [currentQuery, setCurrentQuery] = useState(initialQuery);
  const [category, setCategory] = useState<string | undefined>(categoryTag);
  const [brand, setBrand] = useState<string | undefined>(brandTag);

  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchProducts = useCallback(
    async (query: string, pageNum: number, append: boolean = false) => {
      // Cancel any pending request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      abortControllerRef.current = new AbortController();

      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        
        if (query) params.set("search_terms", query);
        if (category) params.set("categories_tags_en", category);
        if (brand) params.set("brands_tags", brand);
        if (nutritionGrade) params.set("nutrition_grades_tags", nutritionGrade);
        if (novaGroup) params.set("nova_groups_tags", String(novaGroup));
        if (fields) params.set("fields", fields);
        
        params.set("page", String(pageNum));
        params.set("page_size", String(pageSize));
        params.set("sort_by", sortBy);

        const response = await fetch(`/api/search?${params.toString()}`, {
          signal: abortControllerRef.current.signal,
        });

        const data: SearchResponse = await response.json();

        if (!data.success) {
          setError(data.error ?? "Search failed");
          return;
        }

        const products = data.products ?? [];
        
        if (append) {
          setResults((prev) => [...prev, ...products]);
        } else {
          setResults(products);
        }
        
        setTotalCount(data.count ?? 0);
        setTotalPages(data.page_count ?? 0);
        setPage(pageNum);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          // Request was cancelled, ignore
          return;
        }
        setError(err instanceof Error ? err.message : "Search failed");
      } finally {
        setIsLoading(false);
      }
    },
    [category, brand, nutritionGrade, novaGroup, pageSize, sortBy, fields]
  );

  const search = useCallback(
    async (query: string) => {
      setCurrentQuery(query);
      setPage(1);
      await fetchProducts(query, 1, false);
    },
    [fetchProducts]
  );

  const loadMore = useCallback(async () => {
    if (isLoading || page >= totalPages) return;
    await fetchProducts(currentQuery, page + 1, true);
  }, [isLoading, page, totalPages, currentQuery, fetchProducts]);

  const reset = useCallback(() => {
    setResults([]);
    setError(null);
    setTotalCount(0);
    setPage(1);
    setTotalPages(0);
    setCurrentQuery("");
  }, []);

  // Auto-fetch on mount if enabled
  useEffect(() => {
    if (autoFetch && initialQuery) {
      search(initialQuery);
    }
  }, [autoFetch, initialQuery, search]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  return {
    results,
    isLoading,
    error,
    totalCount,
    page,
    totalPages,
    hasMore: page < totalPages,
    search,
    loadMore,
    reset,
    setCategory,
    setBrand,
    category,
    brand,
  };
}

// ============================================
// TAXONOMY SUGGESTIONS HOOK
// ============================================

interface UseTaxonomySuggestionsOptions {
  /** Type of taxonomy to get suggestions for */
  tagType: TaxonomyType;
  /** Debounce delay in ms */
  debounceMs?: number;
  /** Max number of suggestions */
  limit?: number;
  /** Minimum characters before fetching */
  minChars?: number;
}

export interface UseTaxonomySuggestionsReturn {
  /** Suggestions */
  suggestions: string[];
  /** Loading state */
  isLoading: boolean;
  /** Error message if any */
  error: string | null;
  /** Fetch suggestions for a term */
  getSuggestions: (term: string) => void;
  /** Clear suggestions */
  clear: () => void;
}

export function useTaxonomySuggestions(
  options: UseTaxonomySuggestionsOptions
): UseTaxonomySuggestionsReturn {
  const { tagType, debounceMs = 200, limit = 10, minChars = 2 } = options;

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const fetchSuggestions = useCallback(
    async (term: string) => {
      // Cancel any pending request
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      abortControllerRef.current = new AbortController();

      setIsLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          tagtype: tagType,
          term,
          limit: String(limit),
        });

        const response = await fetch(`/api/suggest?${params.toString()}`, {
          signal: abortControllerRef.current.signal,
        });

        const data: SuggestResponse = await response.json();

        if (!data.success) {
          setError(data.error ?? "Failed to get suggestions");
          return;
        }

        setSuggestions(data.suggestions ?? []);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          // Request was cancelled, ignore
          return;
        }
        setError(err instanceof Error ? err.message : "Failed to get suggestions");
      } finally {
        setIsLoading(false);
      }
    },
    [tagType, limit]
  );

  const getSuggestions = useCallback(
    (term: string) => {
      // Clear any pending timeout
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      // Don't fetch for short terms
      if (term.length < minChars) {
        setSuggestions([]);
        return;
      }

      // Debounce the request
      timeoutRef.current = setTimeout(() => {
        fetchSuggestions(term);
      }, debounceMs);
    },
    [minChars, debounceMs, fetchSuggestions]
  );

  const clear = useCallback(() => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setSuggestions([]);
    setError(null);
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  return {
    suggestions,
    isLoading,
    error,
    getSuggestions,
    clear,
  };
}

// ============================================
// COMBINED SEARCH HOOK (Local + OFF)
// ============================================

/**
 * Hook that searches both local database and OFF,
 * prioritizing local results and filling in with OFF.
 */
export function useCombinedSearch() {
  const offSearch = useOFFSearch();
  
  // This could be extended to merge results from
  // local Convex queries with OFF results
  
  return {
    ...offSearch,
    // Could add: localResults, mergedResults, etc.
  };
}
