// convex/items.ts
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * List all items.
 *
 * Right now this REQUIRES authentication, like your messages.
 * If you want search to be public later, you can delete the auth check.
 */
export const list = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }

    // Later you can add .filter() calls here for store-specific, etc.
    return await ctx.db.query("items").order("desc").collect();
  },
});

/**
 * Add a new item (for your crowdsourcing UI).
 */
export const add = mutation({
  args: {
    name: v.string(),
    category: v.string(),
    brand: v.string(),
    size: v.string(),
    sizeNumeric: v.optional(v.number()),
    price: v.number(),
    pricePerUnit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }

    return await ctx.db.insert("items", {
      ...args,
      createdAt: Date.now(),
    });
  },
});
