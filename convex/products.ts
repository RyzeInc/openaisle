import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

export const getByUpc = query({
  args: { upc: v.string() },
  handler: async (ctx, { upc }) => {
    return await ctx.db.query("products").withIndex("by_upc", (q) => q.eq("upc", upc)).unique();
  },
});

export const upsertByUpc = mutation({
  args: {
    upc: v.string(),
    name: v.optional(v.string()),
    brand: v.optional(v.string()),
    sizeText: v.optional(v.string()),
  },
  handler: async (ctx, { upc, name, brand, sizeText }) => {
    const now = Date.now();
    const existing = await ctx.db.query("products").withIndex("by_upc", (q) => q.eq("upc", upc)).unique();

    if (!existing) {
      const id = await ctx.db.insert("products", {
        upc,
        name,
        brand,
        sizeText,
        createdAt: now,
        updatedAt: now,
      });
      return id;
    }

    await ctx.db.patch(existing._id, {
      name: name ?? existing.name,
      brand: brand ?? existing.brand,
      sizeText: sizeText ?? existing.sizeText,
      updatedAt: now,
    });

    const nextName = name ?? existing.name ?? `UPC ${upc}`;
    const nextBrand = brand ?? existing.brand;
    const nextSizeText = sizeText ?? existing.sizeText;
    const searchText = [nextName, nextBrand, upc].filter(Boolean).join(" ");

    const snapshots = await ctx.db
      .query("storeProducts")
      .withIndex("by_product", (q) => q.eq("productId", existing._id))
      .collect();

    await Promise.all(
      snapshots.map((snap) =>
        ctx.db.patch(snap._id, {
          name: nextName,
          brand: nextBrand,
          sizeText: nextSizeText,
          searchText,
        }),
      ),
    );

    return existing._id;
  },
});

export const searchStoreProducts = query({
  args: {
    query: v.optional(v.string()),
    storeId: v.optional(v.id("stores")),
    brand: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, { query, storeId, brand, limit }) => {
    const text = (query ?? "").trim();
    const take = Math.max(1, Math.min(limit ?? 25, 50));

    if (!text) {
      let base = storeId
        ? ctx.db.query("storeProducts").withIndex("by_store_updated", (q) => q.eq("storeId", storeId))
        : ctx.db.query("storeProducts");

      if (brand) {
        base = base.filter((q) => q.eq(q.field("brand"), brand));
      }

      return await base.order("desc").take(take);
    }

    return await ctx.db
      .query("storeProducts")
      .withSearchIndex("search_store_products", (q) => {
        let builder = q.search("searchText", text);
        if (storeId) builder = builder.eq("storeId", storeId);
        if (brand) builder = builder.eq("brand", brand);
        return builder;
      })
      .take(take);
  },
});

export const getProductById = query({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    const product = await ctx.db.get(productId);
    if (!product) return null;
    
    // Get the first store product to get image/description if available
    const storeProduct = await ctx.db
      .query("storeProducts")
      .withIndex("by_product", (q) => q.eq("productId", productId))
      .first();
    
    return {
      _id: product._id,
      upc: product.upc,
      name: product.name ?? storeProduct?.name ?? `Product ${product.upc}`,
      brand: product.brand ?? storeProduct?.brand,
      size: product.sizeText ?? storeProduct?.sizeText,
      description: null, // Add description field to schema if needed
      imageUrl: null, // Add imageUrl field to storeProducts schema if needed
    };
  },
});

export const getPriceObservationsForProduct = query({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    // Get all store products for this product
    const storeProducts = await ctx.db
      .query("storeProducts")
      .withIndex("by_product", (q) => q.eq("productId", productId))
      .collect();
    
    // Build observations from store products (they already have latest prices)
    return storeProducts.map((sp) => ({
      storeId: sp.storeId,
      priceCents: sp.priceCents,
      observedAt: sp.observedAt,
    }));
  },
});
