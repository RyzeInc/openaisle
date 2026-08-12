"use client";

import * as React from "react";
import { Search, Loader2, Package, X } from "lucide-react";
import { ProductImage } from "@/components/ui/product-image";
import { Button } from "@/components/ui/button";
import { searchProductsForItem } from "@/lib/receipt/productMatcher";
import type { ProductSearchResult } from "@/lib/receipt/types";

/**
 * ProductPickerSheet — "this isn't the right item, find the right one".
 *
 * Uses the same `searchProductsForItem` lookup the receipt review flow uses, so
 * correcting a bad match works identically whether the item came from a barcode
 * scan or off a receipt line.
 */
export function ProductPickerSheet({
  isOpen,
  onClose,
  onSelect,
  initialQuery = "",
  title = "Find the right product",
}: {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (product: ProductSearchResult) => void;
  initialQuery?: string;
  title?: string;
}) {
  const [query, setQuery] = React.useState(initialQuery);
  const [results, setResults] = React.useState<ProductSearchResult[]>([]);
  const [isSearching, setIsSearching] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [hasSearched, setHasSearched] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Reset to a clean slate each time the sheet opens.
  React.useEffect(() => {
    if (!isOpen) return;
    setQuery(initialQuery);
    setResults([]);
    setError(null);
    setHasSearched(false);
    const t = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(t);
  }, [isOpen, initialQuery]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;

    setIsSearching(true);
    setError(null);
    setResults([]);
    try {
      setResults(await searchProductsForItem(q));
    } catch {
      setError("Couldn't search right now. Check your connection and try again.");
    } finally {
      setIsSearching(false);
      setHasSearched(true);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[60] bg-black/40"
        onClick={onClose}
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="fixed inset-x-0 bottom-0 z-[61] max-h-[85vh] overflow-y-auto rounded-t-3xl bg-[#F4EFE6] shadow-2xl pb-[calc(24px+env(safe-area-inset-bottom))]"
      >
        <div className="sticky top-0 z-10 bg-[#F4EFE6] px-4 pt-3 pb-2">
          <div className="mx-auto h-1 w-10 rounded-full bg-black/20" />
          <div className="mt-3 flex items-center justify-between">
            <h2 className="text-base font-semibold text-black">{title}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close product search"
              className="flex size-11 items-center justify-center rounded-full text-black/50 transition-colors hover:bg-black/5 hover:text-black"
            >
              <X className="size-5" />
            </button>
          </div>
        </div>

        <div className="space-y-3 px-4 pb-4">
          <form onSubmit={runSearch} className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-black/40" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name or brand…"
                aria-label="Product search"
                className="w-full rounded-xl border border-black/10 bg-white/70 py-3 pl-10 pr-4 text-sm text-black"
              />
            </div>
            <Button type="submit" disabled={isSearching || !query.trim()}>
              {isSearching ? <Loader2 className="size-4 animate-spin" /> : "Search"}
            </Button>
          </form>

          {error && (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              {error}
            </div>
          )}

          {isSearching && (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="size-6 animate-spin text-[#6c47ff]" />
            </div>
          )}

          {!isSearching && results.length > 0 && (
            <ul className="space-y-2">
              {results.map((result) => (
                <li key={result.upc}>
                  <button
                    type="button"
                    onClick={() => onSelect(result)}
                    className="flex w-full items-center gap-3 rounded-xl border border-black/10 bg-white/70 p-2.5 text-left transition-colors hover:bg-white"
                  >
                    {result.imageUrl ? (
                      <ProductImage src={result.imageUrl} alt={result.name} size="sm" />
                    ) : (
                      <div className="flex size-10 items-center justify-center rounded-lg bg-black/10">
                        <Package className="size-4 text-black/40" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-black">{result.name}</p>
                      <p className="truncate text-xs text-black/50">
                        {[result.brand, result.sizeText].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-black/40">
                      {Math.round(result.matchScore * 100)}%
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {!isSearching && hasSearched && results.length === 0 && !error && (
            <div className="py-8 text-center">
              <p className="text-sm font-medium text-black/70">No products found</p>
              <p className="mt-1 text-xs text-black/50">
                Try a shorter search — just the brand or product name.
              </p>
            </div>
          )}

          {!isSearching && !hasSearched && !error && (
            <p className="py-8 text-center text-xs text-black/50">
              Search the catalog to attach this price to the right product.
            </p>
          )}
        </div>
      </div>
    </>
  );
}
