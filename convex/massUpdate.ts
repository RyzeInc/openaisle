/**
 * Mass Update Queries & Mutations
 * 
 * Provides batch operations for updating product and store display names
 * in the admin panel with Excel-like editing interface.
 */

import { v } from "convex/values";
import { query, mutation } from "./_generated/server";
import { requireAdmin } from "./lib/auth";

/**
 * Get all products for mass update with relevant fields
 */
export const getProductsForMassUpdate = query({
  args: {
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const limit = args.limit ?? 100;
    const offset = args.offset ?? 0;

    const products = await ctx.db
      .query("products")
      .order("desc")
      .collect();

    const total = products.length;
    const paginated = products.slice(offset, offset + limit);

    return {
      products: paginated.map((p) => ({
        _id: p._id,
        name: p.name ?? "",
        displayName: p.displayName ?? "",
        brand: p.brand ?? "",
        upc: p.upc,
        sizeText: p.sizeText ?? "",
        imageUrl: p.imageUrl,
      })),
      total,
      hasMore: offset + limit < total,
    };
  },
});

/**
 * Get all stores for mass update with relevant fields
 */
export const getStoresForMassUpdate = query({
  args: {
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const limit = args.limit ?? 100;
    const offset = args.offset ?? 0;

    const stores = await ctx.db
      .query("stores")
      .order("desc")
      .collect();

    // Get chain names
    const storesWithChains = await Promise.all(
      stores.map(async (store) => {
        const chain = await ctx.db.get(store.chainId);
        return {
          _id: store._id,
          name: store.name,
          displayName: store.displayName ?? "",
          chainName: chain?.name ?? "",
          address: store.address ?? "",
          kind: store.kind,
          lat: store.lat,
          lng: store.lng,
        };
      })
    );

    const total = storesWithChains.length;
    const paginated = storesWithChains.slice(offset, offset + limit);

    return {
      stores: paginated,
      total,
      hasMore: offset + limit < total,
    };
  },
});

/**
 * Update a single product's display name
 */
export const updateProductDisplayName = mutation({
  args: {
    productId: v.id("products"),
    displayName: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await ctx.db.patch(args.productId, {
      displayName: args.displayName || undefined,
      updatedAt: Date.now(),
    });

    return { success: true };
  },
});

/**
 * Update a single store's display name
 */
export const updateStoreDisplayName = mutation({
  args: {
    storeId: v.id("stores"),
    displayName: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await ctx.db.patch(args.storeId, {
      displayName: args.displayName || undefined,
    });

    return { success: true };
  },
});

/**
 * Batch update multiple product display names
 */
export const batchUpdateProductDisplayNames = mutation({
  args: {
    updates: v.array(
      v.object({
        productId: v.id("products"),
        displayName: v.string(),
      })
    ),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const results = await Promise.all(
      args.updates.map(async (update) => {
        try {
          await ctx.db.patch(update.productId, {
            displayName: update.displayName || undefined,
            updatedAt: Date.now(),
          });
          return { productId: update.productId, success: true };
        } catch (error) {
          return {
            productId: update.productId,
            success: false,
            error: error instanceof Error ? error.message : "Unknown error",
          };
        }
      })
    );

    return {
      success: results.every((r) => r.success),
      results,
    };
  },
});

/**
 * Batch update multiple store display names
 */
export const batchUpdateStoreDisplayNames = mutation({
  args: {
    updates: v.array(
      v.object({
        storeId: v.id("stores"),
        displayName: v.string(),
      })
    ),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const results = await Promise.all(
      args.updates.map(async (update) => {
        try {
          await ctx.db.patch(update.storeId, {
            displayName: update.displayName || undefined,
          });
          return { storeId: update.storeId, success: true };
        } catch (error) {
          return {
            storeId: update.storeId,
            success: false,
            error: error instanceof Error ? error.message : "Unknown error",
          };
        }
      })
    );

    return {
      success: results.every((r) => r.success),
      results,
    };
  },
});

/**
 * Search products by name, brand, or UPC for filtering
 */
export const searchProductsForMassUpdate = query({
  args: {
    searchTerm: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const limit = args.limit ?? 100;
    const searchLower = args.searchTerm.toLowerCase();

    const allProducts = await ctx.db.query("products").collect();

    const filtered = allProducts.filter((p) => {
      return (
        p.name?.toLowerCase().includes(searchLower) ||
        p.brand?.toLowerCase().includes(searchLower) ||
        p.upc.includes(args.searchTerm) ||
        p.displayName?.toLowerCase().includes(searchLower)
      );
    });

    return {
      products: filtered.slice(0, limit).map((p) => ({
        _id: p._id,
        name: p.name ?? "",
        displayName: p.displayName ?? "",
        brand: p.brand ?? "",
        upc: p.upc,
        sizeText: p.sizeText ?? "",
        imageUrl: p.imageUrl,
      })),
      total: filtered.length,
    };
  },
});

/**
 * Search stores by name or address for filtering
 */
export const searchStoresForMassUpdate = query({
  args: {
    searchTerm: v.string(),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const limit = args.limit ?? 100;
    const searchLower = args.searchTerm.toLowerCase();

    const allStores = await ctx.db.query("stores").collect();

    const filtered = allStores.filter((s) => {
      return (
        s.name.toLowerCase().includes(searchLower) ||
        s.address?.toLowerCase().includes(searchLower) ||
        s.displayName?.toLowerCase().includes(searchLower)
      );
    });

    const storesWithChains = await Promise.all(
      filtered.slice(0, limit).map(async (store) => {
        const chain = await ctx.db.get(store.chainId);
        return {
          _id: store._id,
          name: store.name,
          displayName: store.displayName ?? "",
          chainName: chain?.name ?? "",
          address: store.address ?? "",
          kind: store.kind,
          lat: store.lat,
          lng: store.lng,
        };
      })
    );

    return {
      stores: storesWithChains,
      total: filtered.length,
    };
  },
});
