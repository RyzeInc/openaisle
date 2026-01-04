import { mutation, query, type QueryCtx } from "./_generated/server";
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

async function latestObservation(ctx: QueryCtx, storeId: Id<"stores">, productId: Id<"products">) {
  return await ctx.db
    .query("priceObservations")
    .withIndex("by_store_product_time", (q) => q.eq("storeId", storeId).eq("productId", productId))
    .order("desc")
    .first();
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

// ========================
// BASKET MUTATIONS
// ========================

/**
 * Ensure a basket exists for the owner, creating one if needed.
 * Returns the basket ID.
 */
export const ensureBasket = mutation({
  args: { ownerKey: v.string(), name: v.optional(v.string()) },
  handler: async (ctx, { ownerKey, name }) => {
    const existing = await ctx.db
      .query("baskets")
      .withIndex("by_owner", (q) => q.eq("ownerKey", ownerKey))
      .first();
    
    if (existing) return existing._id;

    const now = Date.now();
    return await ctx.db.insert("baskets", {
      ownerKey,
      name: name ?? "My Basket",
      createdAt: now,
      updatedAt: now,
    });
  },
});

/**
 * Add a product to the basket.
 * If the product already exists, increments the quantity.
 */
export const addItem = mutation({
  args: {
    ownerKey: v.string(),
    productId: v.id("products"),
    quantity: v.optional(v.number()),
  },
  handler: async (ctx, { ownerKey, productId, quantity }) => {
    const now = Date.now();
    const qty = quantity ?? 1;

    // Ensure basket exists
    let basket = await ctx.db
      .query("baskets")
      .withIndex("by_owner", (q) => q.eq("ownerKey", ownerKey))
      .first();

    if (!basket) {
      const basketId = await ctx.db.insert("baskets", {
        ownerKey,
        name: "My Basket",
        createdAt: now,
        updatedAt: now,
      });
      basket = await ctx.db.get(basketId);
    }

    if (!basket) throw new Error("Failed to create basket");

    // Check if product already in basket
    const existing = await ctx.db
      .query("basketItems")
      .withIndex("by_basket_product", (q) =>
        q.eq("basketId", basket._id).eq("productId", productId)
      )
      .first();

    if (existing) {
      // Increment quantity
      await ctx.db.patch(existing._id, {
        quantity: existing.quantity + qty,
        updatedAt: now,
      });
      await ctx.db.patch(basket._id, { updatedAt: now });
      return existing._id;
    }

    // Add new item
    const itemId = await ctx.db.insert("basketItems", {
      basketId: basket._id,
      productId,
      quantity: qty,
      quantityUnit: "ea",
      addedAt: now,
      updatedAt: now,
    });

    await ctx.db.patch(basket._id, { updatedAt: now });
    return itemId;
  },
});

/**
 * Update the quantity of a basket item.
 * If quantity is 0 or less, removes the item.
 */
export const updateQuantity = mutation({
  args: {
    itemId: v.id("basketItems"),
    quantity: v.number(),
  },
  handler: async (ctx, { itemId, quantity }) => {
    const item = await ctx.db.get(itemId);
    if (!item) throw new Error("Basket item not found");

    const now = Date.now();

    if (quantity <= 0) {
      await ctx.db.delete(itemId);
    } else {
      await ctx.db.patch(itemId, { quantity, updatedAt: now });
    }

    // Update basket timestamp
    const basket = await ctx.db.get(item.basketId);
    if (basket) {
      await ctx.db.patch(basket._id, { updatedAt: now });
    }

    return { deleted: quantity <= 0 };
  },
});

/**
 * Remove an item from the basket.
 */
export const removeItem = mutation({
  args: { itemId: v.id("basketItems") },
  handler: async (ctx, { itemId }) => {
    const item = await ctx.db.get(itemId);
    if (!item) return { deleted: false };

    await ctx.db.delete(itemId);

    // Update basket timestamp
    const basket = await ctx.db.get(item.basketId);
    if (basket) {
      await ctx.db.patch(basket._id, { updatedAt: Date.now() });
    }

    return { deleted: true };
  },
});

/**
 * Clear all items from the basket.
 */
export const clearBasket = mutation({
  args: { ownerKey: v.string() },
  handler: async (ctx, { ownerKey }) => {
    const basket = await ctx.db
      .query("baskets")
      .withIndex("by_owner", (q) => q.eq("ownerKey", ownerKey))
      .first();

    if (!basket) return { deleted: 0 };

    const items = await ctx.db
      .query("basketItems")
      .withIndex("by_basket", (q) => q.eq("basketId", basket._id))
      .collect();

    for (const item of items) {
      await ctx.db.delete(item._id);
    }

    await ctx.db.patch(basket._id, { updatedAt: Date.now() });

    return { deleted: items.length };
  },
});

/**
 * Get enriched basket with full price observation data for each item.
 * Used for detailed basket view with confidence indicators.
 */
export const getDetailedBasketView = query({
  args: {
    ownerKey: v.string(),
    currentStoreId: v.optional(v.id("stores")),
    compareStoreId: v.optional(v.id("stores")),
  },
  handler: async (ctx, { ownerKey, currentStoreId, compareStoreId }) => {
    const basket = await ctx.db
      .query("baskets")
      .withIndex("by_owner", (q) => q.eq("ownerKey", ownerKey))
      .first();

    if (!basket) {
      return { basket: null, lines: [], totals: { current: 0, compare: 0, delta: 0 } };
    }

    const items = await ctx.db
      .query("basketItems")
      .withIndex("by_basket", (q) => q.eq("basketId", basket._id))
      .collect();

    type DetailedLine = {
      id: Id<"basketItems">;
      productId: Id<"products"> | null;
      upc: string | null;
      name: string;
      brand: string | null;
      sizeText: string | null;
      quantity: number;
      quantityUnit: string;
      currentPriceCents: number | null;
      comparePriceCents: number | null;
      deltaCents: number | null;
      currentObservedAt: number | null;
      compareObservedAt: number | null;
      matchType: "exact" | "equivalent" | "different-size" | "substitute" | "missing";
      addedAt: number;
      updatedAt: number;
    };

    const lines: DetailedLine[] = [];
    let totalCurrent = 0;
    let totalCompare = 0;

    for (const it of items) {
      const product = it.productId ? await ctx.db.get(it.productId) : null;

      // Get full observations for confidence display
      const currentObs = currentStoreId && it.productId
        ? await latestObservation(ctx, currentStoreId, it.productId)
        : null;
      const compareObs = compareStoreId && it.productId
        ? await latestObservation(ctx, compareStoreId, it.productId)
        : null;

      const currentCents = currentObs?.priceCents ?? null;
      const compareCents = compareObs?.priceCents ?? null;

      if (currentCents != null) totalCurrent += currentCents * it.quantity;
      if (compareCents != null) totalCompare += compareCents * it.quantity;

      const deltaCents =
        compareCents != null && currentCents != null
          ? (compareCents - currentCents) * it.quantity
          : null;

      // Determine match type for comparison
      let matchType: DetailedLine["matchType"] = "exact";
      if (compareStoreId) {
        if (!compareObs) matchType = "missing";
        // Future: detect equivalent/substitute via catalogItems
      }

      lines.push({
        id: it._id,
        productId: it.productId ?? null,
        upc: product?.upc ?? null,
        name: product?.name ?? (product?.upc ? `UPC ${product.upc}` : "Unknown item"),
        brand: product?.brand ?? null,
        sizeText: product?.sizeText ?? null,
        quantity: it.quantity,
        quantityUnit: it.quantityUnit ?? "ea",
        currentPriceCents: currentCents,
        comparePriceCents: compareCents,
        deltaCents,
        currentObservedAt: currentObs?.observedAt ?? null,
        compareObservedAt: compareObs?.observedAt ?? null,
        matchType,
        addedAt: it.addedAt,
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
