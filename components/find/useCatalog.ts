"use client";

import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { comparePrices, type Comparison } from "@/lib/priceCompare";
import { usePricesByProduct, useStoreDirectory } from "./usePrices";

export type CatalogItem = {
  id: string;
  name: string;
  /** Brand and size. */
  detail: string;
  imageUrl?: string;
  /** Undefined while this item's prices are still loading. */
  comparison?: Comparison;
};

/**
 * Items matching a search, or the newest ones when it's empty. Items with a
 * price come first; otherwise the search ranking is kept.
 */
export function useCatalog(query: string, limit = 30): { items?: CatalogItem[]; now: number } {
  const catalog = useQuery(api.products.searchProductsCatalog, { query, limit });
  const directory = useStoreDirectory();
  const ids = useMemo(() => (catalog ?? []).map((p) => p._id as string), [catalog]);
  const prices = usePricesByProduct(ids, directory);
  const [now] = useState(() => Date.now());

  const items = useMemo(() => {
    if (!catalog || !directory) return undefined;

    const all: CatalogItem[] = catalog.map((product) => {
      const record = prices.get(product._id);
      return {
        id: product._id,
        name: product.name,
        detail: [product.brand, product.sizeText].filter(Boolean).join(", "),
        imageUrl: product.imageUrl,
        comparison: record && comparePrices(record.rows, now),
      };
    });
    const hasPrice = (item: CatalogItem) => !!item.comparison?.rows.length;
    return [...all.filter(hasPrice), ...all.filter((item) => !hasPrice(item))];
  }, [catalog, directory, prices, now]);

  return { items, now };
}
