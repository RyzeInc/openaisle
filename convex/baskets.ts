import { mutation, query, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  assertOwns,
  isAnonymousOwnerKey,
  requireIdentity,
  resolveOwnerForRead,
  resolveOwnerForWrite,
} from "./lib/auth";

function formatMoney(cents: number | null | undefined): string | null {
  if (cents == null) return null;
  return `$${(cents / 100).toFixed(2)}`;
}

/**
 * Get the best available price for a product at a store.
 * Priority: priceObservations (most recent) -> storeProducts snapshot
 */
async function getProductPrice(ctx: QueryCtx, storeId: Id<"stores">, productId: Id<"products">): Promise<number | null> {
  // First try priceObservations (most accurate/recent)
  const obs = await ctx.db
    .query("priceObservations")
    .withIndex("by_store_product_time", (q) => q.eq("storeId", storeId).eq("productId", productId))
    .order("desc")
    .first();
  
  if (obs?.priceCents != null) {
    return obs.priceCents;
  }
  
  // Fall back to storeProducts snapshot
  const storeProduct = await ctx.db
    .query("storeProducts")
    .withIndex("by_store_product", (q) => q.eq("storeId", storeId).eq("productId", productId))
    .first();
  
  return storeProduct?.priceCents ?? null;
}

async function latestPriceCents(ctx: QueryCtx, storeId: Id<"stores">, productId: Id<"products">): Promise<number | null> {
  return getProductPrice(ctx, storeId, productId);
}

async function latestObservation(ctx: QueryCtx, storeId: Id<"stores">, productId: Id<"products">) {
  // First try priceObservations
  const obs = await ctx.db
    .query("priceObservations")
    .withIndex("by_store_product_time", (q) => q.eq("storeId", storeId).eq("productId", productId))
    .order("desc")
    .first();
  
  if (obs) return obs;
  
  // Fall back to storeProducts and convert to similar shape
  const storeProduct = await ctx.db
    .query("storeProducts")
    .withIndex("by_store_product", (q) => q.eq("storeId", storeId).eq("productId", productId))
    .first();
  
  if (storeProduct) {
    return {
      priceCents: storeProduct.priceCents,
      priceBasis: storeProduct.priceBasis,
      promotionText: storeProduct.promotionText,
      promotionEffectiveCents: storeProduct.promotionEffectiveCents,
      promotion: storeProduct.promotion,
      observedAt: storeProduct.observedAt,
      matchConfidence: storeProduct.matchConfidence,
    };
  }
  
  return null;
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
    ownerKey: v.optional(v.string()),
    currentStoreId: v.optional(v.id("stores")),
    compareStoreId: v.optional(v.id("stores")),
  },
  handler: async (ctx, { ownerKey, currentStoreId, compareStoreId }) => {
    const owner = await resolveOwnerForRead(ctx, ownerKey);
    const basket = owner
      ? await ctx.db.query("baskets").withIndex("by_owner", (q) => q.eq("ownerKey", owner.ownerKey)).first()
      : null;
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
  args: { ownerKey: v.optional(v.string()), name: v.optional(v.string()) },
  handler: async (ctx, { ownerKey, name }) => {
    const owner = await resolveOwnerForWrite(ctx, ownerKey);
    const existing = await ctx.db
      .query("baskets")
      .withIndex("by_owner", (q) => q.eq("ownerKey", owner.ownerKey))
      .first();

    if (existing) return existing._id;

    const now = Date.now();
    return await ctx.db.insert("baskets", {
      ownerKey: owner.ownerKey,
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
    ownerKey: v.optional(v.string()),
    productId: v.id("products"),
    quantity: v.optional(v.number()),
  },
  handler: async (ctx, { ownerKey, productId, quantity }) => {
    const now = Date.now();
    const qty = quantity ?? 1;
    const owner = await resolveOwnerForWrite(ctx, ownerKey);

    // Ensure basket exists
    let basket = await ctx.db
      .query("baskets")
      .withIndex("by_owner", (q) => q.eq("ownerKey", owner.ownerKey))
      .first();

    if (!basket) {
      const basketId = await ctx.db.insert("baskets", {
        ownerKey: owner.ownerKey,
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
    ownerKey: v.optional(v.string()),
  },
  handler: async (ctx, { itemId, quantity, ownerKey }) => {
    const item = await ctx.db.get(itemId);
    if (!item) throw new Error("Basket item not found");

    // Addressed by item id, so nothing here ties the row to the caller unless
    // we check the owning basket.
    const basket = await ctx.db.get(item.basketId);
    if (!basket) throw new Error("Basket not found");
    await assertOwns(ctx, basket.ownerKey, ownerKey);

    const now = Date.now();

    if (quantity <= 0) {
      await ctx.db.delete(itemId);
    } else {
      await ctx.db.patch(itemId, { quantity, updatedAt: now });
    }

    await ctx.db.patch(basket._id, { updatedAt: now });

    return { deleted: quantity <= 0 };
  },
});

/**
 * Remove an item from the basket.
 */
export const removeItem = mutation({
  args: { itemId: v.id("basketItems"), ownerKey: v.optional(v.string()) },
  handler: async (ctx, { itemId, ownerKey }) => {
    const item = await ctx.db.get(itemId);
    if (!item) return { deleted: false };

    const basket = await ctx.db.get(item.basketId);
    if (!basket) return { deleted: false };
    await assertOwns(ctx, basket.ownerKey, ownerKey);

    await ctx.db.delete(itemId);
    await ctx.db.patch(basket._id, { updatedAt: Date.now() });

    return { deleted: true };
  },
});

/**
 * Clear all items from the basket.
 */
export const clearBasket = mutation({
  args: { ownerKey: v.optional(v.string()) },
  handler: async (ctx, { ownerKey }) => {
    const owner = await resolveOwnerForWrite(ctx, ownerKey);
    const basket = await ctx.db
      .query("baskets")
      .withIndex("by_owner", (q) => q.eq("ownerKey", owner.ownerKey))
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

/** Max priceObservations re-keyed per call; more are reported via `remaining`. */
const CLAIM_OBSERVATION_BATCH = 500;

/**
 * Re-key a device's anonymous data onto the signed-in user.
 *
 * Called once from UserBootstrap after sign-in with the device's stored
 * `oa_owner_key`. Without this, signing in orphans the basket and every past
 * scan, because writes now land under the Clerk id instead of `anon_*`.
 *
 * Idempotent: safe to call repeatedly, and safe to call when there is nothing
 * to claim. Re-run while `remaining > 0` to finish large observation backlogs.
 */
export const claimAnonymousOwner = mutation({
  args: { anonKey: v.string() },
  handler: async (ctx, { anonKey }) => {
    const identity = await requireIdentity(ctx);
    const clerkUserId = identity.subject;

    // Without this check the mutation is an account-takeover primitive: pass
    // someone else's `user_...` key and their data would be re-keyed to you.
    if (!isAnonymousOwnerKey(anonKey) || anonKey === clerkUserId) {
      throw new Error("claimAnonymousOwner only accepts this device's anon_* key");
    }

    const now = Date.now();

    // 1) Basket — merge into an existing one rather than leaving two behind.
    const anonBasket = await ctx.db
      .query("baskets")
      .withIndex("by_owner", (q) => q.eq("ownerKey", anonKey))
      .first();

    let mergedItems = 0;

    if (anonBasket) {
      const ownBasket = await ctx.db
        .query("baskets")
        .withIndex("by_owner", (q) => q.eq("ownerKey", clerkUserId))
        .first();

      if (!ownBasket) {
        await ctx.db.patch(anonBasket._id, { ownerKey: clerkUserId, updatedAt: now });
      } else {
        const anonItems = await ctx.db
          .query("basketItems")
          .withIndex("by_basket", (q) => q.eq("basketId", anonBasket._id))
          .collect();

        for (const item of anonItems) {
          const existing = item.productId
            ? await ctx.db
                .query("basketItems")
                .withIndex("by_basket_product", (q) =>
                  q.eq("basketId", ownBasket._id).eq("productId", item.productId)
                )
                .first()
            : null;

          if (existing) {
            await ctx.db.patch(existing._id, {
              quantity: existing.quantity + item.quantity,
              updatedAt: now,
            });
            await ctx.db.delete(item._id);
          } else {
            await ctx.db.patch(item._id, { basketId: ownBasket._id, updatedAt: now });
          }
          mergedItems++;
        }

        await ctx.db.delete(anonBasket._id);
        await ctx.db.patch(ownBasket._id, { updatedAt: now });
      }
    }

    // 2) Store state — keep whichever the signed-in account already has.
    const anonStoreState = await ctx.db
      .query("userStoreState")
      .withIndex("by_owner", (q) => q.eq("ownerKey", anonKey))
      .first();

    if (anonStoreState) {
      const ownStoreState = await ctx.db
        .query("userStoreState")
        .withIndex("by_owner", (q) => q.eq("ownerKey", clerkUserId))
        .first();

      if (ownStoreState) {
        await ctx.db.delete(anonStoreState._id);
      } else {
        await ctx.db.patch(anonStoreState._id, { ownerKey: clerkUserId, updatedAt: now });
      }
    }

    // 3) Price observations — bounded per call so the mutation stays inside
    // Convex's transaction limits on large histories.
    const observations = await ctx.db
      .query("priceObservations")
      .withIndex("by_owner", (q) => q.eq("ownerKey", anonKey))
      .take(CLAIM_OBSERVATION_BATCH);

    for (const observation of observations) {
      await ctx.db.patch(observation._id, { ownerKey: clerkUserId });
    }

    const remaining = await ctx.db
      .query("priceObservations")
      .withIndex("by_owner", (q) => q.eq("ownerKey", anonKey))
      .take(1);

    return {
      claimedObservations: observations.length,
      mergedItems,
      remaining: remaining.length > 0,
    };
  },
});

/**
 * Get enriched basket with full price observation data for each item.
 * Used for detailed basket view with confidence indicators.
 */
export const getDetailedBasketView = query({
  args: {
    ownerKey: v.optional(v.string()),
    currentStoreId: v.optional(v.id("stores")),
    compareStoreId: v.optional(v.id("stores")),
  },
  handler: async (ctx, { ownerKey, currentStoreId, compareStoreId }) => {
    const owner = await resolveOwnerForRead(ctx, ownerKey);
    const basket = !owner ? null : await ctx.db
      .query("baskets")
      .withIndex("by_owner", (q) => q.eq("ownerKey", owner.ownerKey))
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
      imageUrl: string | null;
      quantity: number;
      quantityUnit: string;
      currentPriceCents: number | null;
      comparePriceCents: number | null;
      deltaCents: number | null;
      currentObservedAt: number | null;
      currentPriceBasis: string | null;
      promotionText: string | null;
      promotionEffectiveCents: number | null;
      promotion: Doc<"priceObservations">["promotion"] | null;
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
        imageUrl: product?.imageUrl ?? product?.imageUrlSmall ?? null,
        quantity: it.quantity,
        quantityUnit: it.quantityUnit ?? "ea",
        currentPriceCents: currentCents,
        currentPriceBasis: currentObs?.priceBasis ?? null,
        promotionText: currentObs?.promotionText ?? null,
        promotionEffectiveCents: currentObs?.promotionEffectiveCents ?? null,
        promotion: currentObs?.promotion ?? null,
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

/**
 * Get basket totals for all stores - for store comparison chips
 * Returns the total cost of the basket at each store where we have price data
 */
export const getBasketStoreTotals = query({
  args: {
    ownerKey: v.optional(v.string()),
  },
  handler: async (ctx, { ownerKey }) => {
    try {
      const owner = await resolveOwnerForRead(ctx, ownerKey);
      const basket = !owner ? null : await ctx.db
        .query("baskets")
        .withIndex("by_owner", (q) => q.eq("ownerKey", owner.ownerKey))
        .first();

      if (!basket) {
        return { stores: [] };
      }

      const items = await ctx.db
        .query("basketItems")
        .withIndex("by_basket", (q) => q.eq("basketId", basket._id))
        .collect();

      if (items.length === 0) {
        return { stores: [] };
      }

      // Get all stores (filter out hidden stores)
      const allStores = await ctx.db.query("stores").collect();
      const visibleStores = allStores.filter(store => store.hidden !== true);
      
      // Get chain info for each store
      const storeChains = await ctx.db.query("storeChains").collect();
      const chainById = new Map(storeChains.map(c => [c._id.toString(), c]));

      // Get all productIds from basket items
      const productIds = items
        .filter(item => item.productId != null)
        .map(item => item.productId!);

      if (productIds.length === 0) {
        return { stores: [] };
      }

      // Pre-fetch all storeProducts for efficiency
      const allStoreProducts = await ctx.db.query("storeProducts").collect();
      
      // Build a map: storeId -> productId -> priceCents
      const priceMap = new Map<string, Map<string, number>>();
      for (const sp of allStoreProducts) {
        const storeKey = sp.storeId.toString();
        if (!priceMap.has(storeKey)) {
          priceMap.set(storeKey, new Map());
        }
        priceMap.get(storeKey)!.set(sp.productId.toString(), sp.priceCents);
      }

      // Calculate totals for each store
      const storeTotals: Array<{
        storeId: string;
        storeName: string;
        chainName: string;
        chainSlug: string;
        totalCents: number;
        itemCount: number;
        availableCount: number;
        substitutedCount: number;
        unavailableCount: number;
      }> = [];

      for (const store of visibleStores) {
        let totalCents = 0;
        let availableCount = 0;
        let unavailableCount = 0;
        const chain = chainById.get(store.chainId.toString());
        const storePrices = priceMap.get(store._id.toString());

        for (const item of items) {
          if (!item.productId) {
            unavailableCount++;
            continue;
          }

          const priceCents = storePrices?.get(item.productId.toString());
          
          if (priceCents != null) {
            totalCents += priceCents * item.quantity;
            availableCount++;
          } else {
            unavailableCount++;
          }
        }

        // Only include stores that have at least some items priced
        if (availableCount > 0) {
          storeTotals.push({
            storeId: store._id.toString(),
            storeName: store.name,
            chainName: chain?.name ?? "Unknown",
            chainSlug: chain?.slug ?? "unknown",
            totalCents,
            itemCount: items.length,
            availableCount,
            substitutedCount: 0,
            unavailableCount,
          });
        }
      }

      // Sort by total (cheapest first)
      storeTotals.sort((a, b) => a.totalCents - b.totalCents);

      return { stores: storeTotals };
    } catch (error) {
      console.error("getBasketStoreTotals error:", error);
      return { stores: [] };
    }
  },
});
