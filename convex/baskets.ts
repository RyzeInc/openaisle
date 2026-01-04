import { query, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";

function formatMoney(cents: number | null | undefined): string | null {
  if (cents == null) return null;
  return `$${(cents / 100).toFixed(2)}`;
}

async function latestPriceCents(ctx: QueryCtx, storeId: Id<"stores">, productId: Id<"products">): Promise<number | null> {
  const obs = await ctx.db
    .query("priceObservations")
    .withIndex("by_store_product_time", (q) => q.eq("storeId", storeId).eq("productId", productId))
    .order("desc")
    .first();
  return obs?.priceCents ?? null;
}

type BasketLine = {
  id: Id<"basketItems">;
  upc: string | null;
  name: string;
  brand: string | null;
  quantity: number;
  currentPrice: string | null;
  comparePrice: string | null;
  delta: string | null;
  updatedAt: number;
};

export const getBasketView = query({
  args: {
    ownerKey: v.string(),
    currentStoreId: v.optional(v.id("stores")),
    compareStoreId: v.optional(v.id("stores")),
  },
  handler: async (ctx, { ownerKey, currentStoreId, compareStoreId }) => {
    const basket = await ctx.db.query("baskets").withIndex("by_owner", (q) => q.eq("ownerKey", ownerKey)).first();
    if (!basket) {
      return { basket: null, lines: [], totals: { current: 0, compare: 0, delta: 0 } };
    }

    const items = await ctx.db.query("basketItems").withIndex("by_basket", (q) => q.eq("basketId", basket._id)).collect();

    const lines: BasketLine[] = [];
    let totalCurrent = 0;
    let totalCompare = 0;

    for (const it of items) {
      const product = it.productId ? await ctx.db.get(it.productId) : null;

      const currentCents = currentStoreId && it.productId ? await latestPriceCents(ctx, currentStoreId, it.productId) : null;
      const compareCents = compareStoreId && it.productId ? await latestPriceCents(ctx, compareStoreId, it.productId) : null;

      // MVP: assume total prices; unit prices handled later
      if (currentCents != null) totalCurrent += currentCents * it.quantity;
      if (compareCents != null) totalCompare += compareCents * it.quantity;

      const delta = (compareCents != null && currentCents != null) ? (compareCents - currentCents) * it.quantity : null;

      lines.push({
        id: it._id,
        upc: product?.upc ?? null,
        name: product?.name ?? (product?.upc ? `UPC ${product.upc}` : "Unknown item"),
        brand: product?.brand ?? null,
        quantity: it.quantity,
        currentPrice: formatMoney(currentCents),
        comparePrice: formatMoney(compareCents),
        delta: delta == null ? null : formatMoney(delta),
        updatedAt: it.updatedAt,
      });
    }

    return {
      basket: { id: basket._id, name: basket.name },
      lines,
      totals: {
        current: totalCurrent,
        compare: totalCompare,
        delta: totalCompare - totalCurrent,
      },
    };
  },
});
