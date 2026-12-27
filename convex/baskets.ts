import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  assertOwns,
  isAnonymousOwnerKey,
  requireIdentity,
  resolveOwnerForRead,
  resolveOwnerForWrite,
} from "./lib/auth";
import { amountForProduct, costOf, pickOffer, type Offer } from "../lib/basket/compareStores";
import { unitLabel } from "../lib/units";
import { MAX_LIST, readList, readWanted, stapleFor, wantedKey } from "../lib/basket/wanted";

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
        name: product?.name ?? (product?.upc ? `UPC ${product.upc}` : it.wanted ?? "Unknown item"),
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

        const ownItems = await ctx.db
          .query("basketItems")
          .withIndex("by_basket", (q) => q.eq("basketId", ownBasket._id))
          .collect();

        for (const item of anonItems) {
          const existing = item.productId
            ? await ctx.db
                .query("basketItems")
                .withIndex("by_basket_product", (q) =>
                  q.eq("basketId", ownBasket._id).eq("productId", item.productId)
                )
                .first()
            : ownItems.find((own) => !own.productId && own.wanted && item.wanted && wantedKey(own.wanted) === wantedKey(item.wanted));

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

// ========================
// THE LIST, AND WHAT IT COSTS AT EVERY STORE
// ========================

async function basketOf(ctx: QueryCtx | MutationCtx, ownerKey: string) {
  return await ctx.db.query("baskets").withIndex("by_owner", (q) => q.eq("ownerKey", ownerKey)).first();
}

/** Adds typed or pasted items: "eggs, milk" or a numbered list. */
export const addList = mutation({
  args: { ownerKey: v.optional(v.string()), text: v.string() },
  handler: async (ctx, { ownerKey, text }) => {
    const owner = await resolveOwnerForWrite(ctx, ownerKey);
    const entries = readList(text.slice(0, 5000));
    if (entries.length === 0) return { added: 0, names: [], full: false };

    const now = Date.now();
    const basketId =
      (await basketOf(ctx, owner.ownerKey))?._id ??
      (await ctx.db.insert("baskets", { ownerKey: owner.ownerKey, name: "My Basket", createdAt: now, updatedAt: now }));
    const items = await ctx.db.query("basketItems").withIndex("by_basket", (q) => q.eq("basketId", basketId)).collect();
    const byKey = new Map(items.filter((it) => it.wanted).map((it) => [wantedKey(it.wanted!), it]));

    let room = MAX_LIST - items.length;
    const names: string[] = [];
    for (const { name, quantity } of entries) {
      const same = byKey.get(wantedKey(name));
      if (same) {
        await ctx.db.patch(same._id, { quantity: Math.min(99, same.quantity + quantity), updatedAt: now });
      } else {
        if (room <= 0) continue;
        room--;
        await ctx.db.insert("basketItems", { basketId, wanted: name, quantity, quantityUnit: "ea", addedAt: now, updatedAt: now });
      }
      names.push(name);
    }
    await ctx.db.patch(basketId, { updatedAt: now });
    return { added: names.length, names, full: names.length < entries.length };
  },
});

/** Settles a line on one product, or with none, goes back to any that fits. */
export const chooseProduct = mutation({
  args: { itemId: v.id("basketItems"), productId: v.optional(v.id("products")), ownerKey: v.optional(v.string()) },
  handler: async (ctx, { itemId, productId, ownerKey }) => {
    const item = await ctx.db.get(itemId);
    const basket = item && (await ctx.db.get(item.basketId));
    if (!item || !basket) throw new Error("Basket item not found");
    await assertOwns(ctx, basket.ownerKey, ownerKey);

    let wanted = item.wanted;
    if (!productId && !wanted && item.productId) {
      wanted = stapleFor((await ctx.db.get(item.productId))?.name ?? "") ?? undefined;
      if (!wanted) throw new Error("There's no plain word for this product");
    }
    await ctx.db.patch(itemId, { productId, wanted, updatedAt: Date.now() });
  },
});

/** Products looked at per line. Each one costs a read of its prices. */
const CANDIDATES = 40;

/**
 * Every line of the basket, with its price at each store that has one. No
 * store is chosen here: the app compares them, or shows one.
 */
export const getBasketComparison = query({
  args: { ownerKey: v.optional(v.string()) },
  handler: async (ctx, { ownerKey }) => {
    const owner = await resolveOwnerForRead(ctx, ownerKey);
    const basket = owner && (await basketOf(ctx, owner.ownerKey));
    const items = basket
      ? await ctx.db.query("basketItems").withIndex("by_basket", (q) => q.eq("basketId", basket._id)).take(MAX_LIST * 2)
      : [];
    if (items.length === 0) return { lines: [], stores: [] };

    const now = Date.now();
    const chains = new Map((await ctx.db.query("storeChains").collect()).map((c) => [c._id, c]));
    const stores = new Map((await ctx.db.query("stores").collect()).filter((s) => !s.hidden).map((s) => [s._id, s]));
    // Products saved before the search index was kept up can't be found by it.
    const unindexed = (await ctx.db.query("products").take(1000)).filter((p) => !p.searchText);

    const lines = await Promise.all(
      items.map(async (it) => {
        const product = it.productId ? await ctx.db.get(it.productId) : null;
        let wanted = it.wanted;
        if (!product && !wanted && it.productId) {
          // The product was deleted. Its last name still says what was meant.
          const last = await ctx.db.query("storeProducts").withIndex("by_product", (q) => q.eq("productId", it.productId!)).first();
          if (last && !last.name.startsWith("UPC ")) wanted = stapleFor(last.name) ?? last.name;
        }

        const plan = !product && wanted ? readWanted(wanted) : null;
        let candidates: Doc<"products">[] = product ? [product] : [];
        if (plan) {
          const indexed = await ctx.db.query("products").withSearchIndex("search_products", (q) => q.search("searchText", plan.find)).take(100);
          candidates = [...indexed, ...unindexed].filter((p) => p.moderationStatus !== "rejected" && plan.fits(p)).slice(0, CANDIDATES);
        }

        const tags = (
          await Promise.all(
            candidates.map(async (p) => {
              const priced = await ctx.db.query("storeProducts").withIndex("by_product", (q) => q.eq("productId", p._id)).take(200);
              return priced.filter((tag) => stores.has(tag.storeId)).map((tag) => ({ p, tag }));
            }),
          )
        ).flat();

        const amount = plan ? plan.amount : product ? amountForProduct(product, tags.map((t) => t.tag), it.estimatedWeight) : undefined;
        const byStore = new Map<Id<"stores">, Offer[]>();
        for (const { p, tag } of tags) {
          const cost = costOf(tag, p, amount);
          if (!cost) continue;
          // Without a usual amount, two packages may hold very different ones.
          const sameAmount = cost.sameAmount && (!plan || !!amount);
          const offer: Offer = {
            storeId: tag.storeId,
            productId: p._id,
            productName: p.displayName ?? p.name ?? `Barcode ${p.upc}`,
            brand: p.brand,
            sizeText: p.sizeText,
            imageUrl: p.imageUrlSmall ?? p.imageUrl,
            priceCents: tag.priceCents,
            priceBasis: tag.priceBasis || "each",
            observedAt: tag.observedAt,
            promotionText: tag.promotionText,
            promotionEffectiveCents: tag.promotionEffectiveCents,
            promotion: tag.promotion,
            costCents: cost.costCents,
            sameAmount,
          };
          byStore.set(tag.storeId, [...(byStore.get(tag.storeId) ?? []), offer]);
        }

        return {
          id: it._id,
          productId: product?._id,
          upc: product?.upc,
          name: product ? (product.displayName ?? product.name ?? `Barcode ${product.upc}`) : (wanted ?? "Unknown item"),
          brand: product?.brand,
          sizeText: product?.sizeText,
          imageUrl: product?.imageUrl ?? product?.imageUrlSmall,
          /** The plain word this could be, or go back to being. */
          anyBrand: product ? (it.wanted ?? stapleFor(product.name ?? "") ?? undefined) : undefined,
          amountLabel: plan ? plan.amountLabel : amount && `${amount.size} ${unitLabel(amount.unit)}`,
          quantity: it.quantity,
          offers: [...byStore.values()].map((offers) => pickOffer(offers, now)!),
        };
      }),
    );

    const used = new Set(lines.flatMap((line) => line.offers.map((o) => o.storeId)));
    return {
      lines,
      stores: [...stores.values()]
        .filter((s) => used.has(s._id))
        .map((s) => ({
          id: s._id as string,
          name: s.displayName ?? s.name,
          chainName: chains.get(s.chainId)?.name,
          address: s.address,
          lat: s.lat,
          lng: s.lng,
        })),
    };
  },
});

/**
 * Get enriched basket with full price observation data for each item.
 *
 * This and getBasketStoreTotals are only for phones still running the app from
 * before the list stopped belonging to a store. Remove them a release later.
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
        name: product?.name ?? (product?.upc ? `UPC ${product.upc}` : it.wanted ?? "Unknown item"),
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
