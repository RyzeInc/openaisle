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

    return existing._id;
  },
});
