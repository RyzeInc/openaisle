import { mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Confirm a shelf scan:
 * - upserts product by UPC
 * - stores a price observation tied to store
 * - adds/increments item in the user's active basket
 */
export const confirmShelfScan = mutation({
  args: {
    ownerKey: v.string(), // userId or deviceId from client
    storeId: v.id("stores"),
    upc: v.string(),

    // cents + semantic interpretation
    priceCents: v.number(),
    priceType: v.union(v.literal("total"), v.literal("unit")),
    unit: v.optional(v.string()), // "lb" / "ea"
    unitQuantity: v.optional(v.number()),

    isStoreBrand: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const fallbackName = `UPC ${args.upc}`;

    // 1) Upsert product
    const existingProduct = await ctx.db.query("products").withIndex("by_upc", (q) => q.eq("upc", args.upc)).unique();
    const productId =
      existingProduct?._id ??
      (await ctx.db.insert("products", {
        upc: args.upc,
        createdAt: now,
        updatedAt: now,
      }));

    const product = existingProduct ?? (await ctx.db.get(productId));
    const name = product?.name ?? fallbackName;
    const brand = product?.brand ?? undefined;
    const sizeText = product?.sizeText ?? undefined;
    const searchText = [name, brand, args.upc].filter(Boolean).join(" ");

    // 2) Record observation
    await ctx.db.insert("priceObservations", {
      ownerKey: args.ownerKey,
      storeId: args.storeId,
      productId,
      catalogItemId: undefined,

      priceCents: args.priceCents,
      priceType: args.priceType,
      unit: args.unit,
      unitQuantity: args.unitQuantity,

      source: "scan",
      observedAt: now,
    });

    // 2b) Update latest per-store snapshot
    const existingStoreProduct = await ctx.db
      .query("storeProducts")
      .withIndex("by_store_product", (q) => q.eq("storeId", args.storeId).eq("productId", productId))
      .unique();

    if (!existingStoreProduct) {
      await ctx.db.insert("storeProducts", {
        storeId: args.storeId,
        productId,
        upc: args.upc,
        name,
        brand,
        sizeText,
        searchText,
        priceCents: args.priceCents,
        priceType: args.priceType,
        unit: args.unit,
        unitQuantity: args.unitQuantity,
        observedAt: now,
        updatedAt: now,
      });
    } else {
      await ctx.db.patch(existingStoreProduct._id, {
        name,
        brand,
        sizeText,
        searchText,
        priceCents: args.priceCents,
        priceType: args.priceType,
        unit: args.unit,
        unitQuantity: args.unitQuantity,
        observedAt: now,
        updatedAt: now,
      });
    }

    // 3) Ensure active basket
    let basket = await ctx.db.query("baskets").withIndex("by_owner", (q) => q.eq("ownerKey", args.ownerKey)).first();
    if (!basket) {
      const basketId = await ctx.db.insert("baskets", { ownerKey: args.ownerKey, name: "Basket", createdAt: now, updatedAt: now });
      basket = await ctx.db.get(basketId);
      if (!basket) throw new Error("Failed to create basket");
    } else {
      await ctx.db.patch(basket._id, { updatedAt: now });
    }

    // 4) Add/increment basket item
    const existingLine = await ctx.db
      .query("basketItems")
      .withIndex("by_basket_product", (q) => q.eq("basketId", basket!._id).eq("productId", productId))
      .unique();

    if (!existingLine) {
      await ctx.db.insert("basketItems", {
        basketId: basket._id,
        productId,
        catalogItemId: undefined,
        quantity: 1,
        quantityUnit: "ea",
        addedAt: now,
        updatedAt: now,
      });
    } else {
      await ctx.db.patch(existingLine._id, {
        quantity: existingLine.quantity + 1,
        updatedAt: now,
      });
    }

    return { ok: true, productId, basketId: basket._id };
  },
});
