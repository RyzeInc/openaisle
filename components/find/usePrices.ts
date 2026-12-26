"use client";

/**
 * Reads for the public price pages. Every one of these is a query the app
 * already uses, and none needs an account.
 */

import { useMemo } from "react";
import { useQueries, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { streetLabel, type PriceRow } from "@/lib/priceCompare";

export type StoreInfo = {
  name: string;
  street?: string;
  lat?: number;
  lng?: number;
  hidden: boolean;
};

export function useStoreDirectory(): Map<string, StoreInfo> | undefined {
  const stores = useQuery(api.stores.listStoreLocations, {});

  return useMemo(
    () =>
      stores &&
      new Map(
        stores.map((s) => [
          s._id as string,
          {
            name: s.displayName || s.name,
            street: streetLabel(s.address),
            lat: s.lat,
            lng: s.lng,
            hidden: s.hidden === true,
          },
        ]),
      ),
    [stores],
  );
}

type StorePrice = {
  storeId: string;
  storeName?: string;
  priceCents: number;
  priceBasis?: string;
  promotionText?: string;
  promotionEffectiveCents?: number;
  promotion?: PriceRow["promotion"];
  observedAt: number;
};

/** Stored prices joined to their stores, minus stores hidden in the app. */
export function toPriceRows(
  prices: StorePrice[],
  directory: Map<string, StoreInfo>,
): PriceRow[] {
  return prices.flatMap((price) => {
    const store = directory.get(price.storeId);
    if (store?.hidden) return [];
    return [
      {
        storeId: price.storeId,
        storeName: store?.name ?? price.storeName ?? "A store",
        street: store?.street,
        priceCents: price.priceCents,
        priceBasis: price.priceBasis,
        observedAt: price.observedAt,
        promotionText: price.promotionText,
        promotionEffectiveCents: price.promotionEffectiveCents,
        promotion: price.promotion,
      },
    ];
  });
}

/**
 * Per-store prices for several products at once. A product is missing from the
 * result only until its query answers. One that no longer exists, or fails to
 * load, comes back with no rows so callers can stop waiting.
 */
export function usePricesByProduct(
  productIds: string[],
  directory: Map<string, StoreInfo> | undefined,
): Map<string, { name: string; rows: PriceRow[] }> {
  const key = productIds.join(",");

  const queries = useMemo(
    () =>
      Object.fromEntries(
        (key ? key.split(",") : []).map((id) => [
          id,
          {
            query: api.products.getProductWithPrices,
            args: { productId: id as Id<"products"> },
          },
        ]),
      ),
    [key],
  );
  const results = useQueries(queries);

  return useMemo(() => {
    const byProduct = new Map<string, { name: string; rows: PriceRow[] }>();
    if (!directory) return byProduct;

    for (const [id, product] of Object.entries(results)) {
      if (product === undefined) continue;
      if (product === null || product instanceof Error) {
        byProduct.set(id, { name: "", rows: [] });
        continue;
      }
      byProduct.set(id, { name: product.name, rows: toPriceRows(product.storePrices, directory) });
    }
    return byProduct;
  }, [results, directory]);
}

/** storeId → how many times this product has been logged at that store. */
export function useSightings(
  productId: string | undefined,
  storeIds: string[],
): Record<string, number> {
  const key = storeIds.join(",");

  const queries = useMemo(
    () =>
      Object.fromEntries(
        (productId && key ? key.split(",") : []).map((storeId) => [
          storeId,
          {
            query: api.priceConsensus.getPriceConsensus,
            args: {
              productId: productId as Id<"products">,
              storeId: storeId as Id<"stores">,
            },
          },
        ]),
      ),
    [productId, key],
  );
  const results = useQueries(queries);

  return useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [storeId, result] of Object.entries(results)) {
      if (!result || result instanceof Error) continue;
      if (result.observationCount) counts[storeId] = result.observationCount;
    }
    return counts;
  }, [results]);
}

/**
 * How many items have a price at two or more stores a shopper can see.
 * Undefined until every candidate has answered.
 */
export function useComparedCount(): number | undefined {
  const top = useQuery(api.market.getTopProducts, { limit: 200 });
  const directory = useStoreDirectory();

  const ids = useMemo(
    () =>
      (top ?? [])
        // Price rows can outlive their product. Those come back with no UPC.
        .filter((p) => p.upc && p.storeCount >= 2)
        .map((p) => p.productId),
    [top],
  );
  const byProduct = usePricesByProduct(ids, directory);

  if (!top || !directory || byProduct.size < ids.length) return undefined;
  return [...byProduct.values()].filter(
    ({ rows }) =>
      // A chain-wide entry ("Whole Foods") may be the same place as a listed branch.
      new Set(rows.map((r) => r.storeId).filter((id) => directory.has(id))).size >= 2,
  ).length;
}
