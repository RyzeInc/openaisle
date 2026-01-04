import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

/** Seeds a few chains + chain-level placeholder stores so the app isn't empty. */
export const ensureSeeded = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();

    const seedChains = [
      { name: "Publix", slug: "publix" },
      { name: "Whole Foods", slug: "whole-foods" },
      { name: "Walmart", slug: "walmart" },
      { name: "Target", slug: "target" },
      { name: "Kroger", slug: "kroger" },
    ];

    for (const c of seedChains) {
      const chain = await ctx.db.query("storeChains").withIndex("by_slug", (q) => q.eq("slug", c.slug)).unique();
      if (!chain) {
        const chainId = await ctx.db.insert("storeChains", { ...c, createdAt: now });
        await ctx.db.insert("stores", {
          chainId,
          name: c.name,
          kind: "chain_default",
          createdAt: now,
        });
      } else {
        // Ensure a chain_default store exists
        const existingStore = await ctx.db
          .query("stores")
          .withIndex("by_chain", (q) => q.eq("chainId", chain!._id))
          .filter((q) => q.eq(q.field("kind"), "chain_default"))
          .first();

        if (!existingStore) {
          await ctx.db.insert("stores", { chainId: chain._id, name: chain.name, kind: "chain_default", createdAt: now });
        }
      }
    }

    return { ok: true };
  },
});

export const listStores = query({
  args: {},
  handler: async (ctx) => {
    const stores = await ctx.db.query("stores").collect();
    // Join chain name
    const chains = await ctx.db.query("storeChains").collect();
    const chainById = new Map(chains.map((c) => [c._id, c]));
    return stores.map((s) => ({
      ...s,
      chainName: chainById.get(s.chainId)?.name ?? "Unknown",
      chainSlug: chainById.get(s.chainId)?.slug ?? "unknown",
    }));
  },
});

export const getUserStoreState = query({
  args: { ownerKey: v.string() },
  handler: async (ctx, { ownerKey }) => {
    return await ctx.db.query("userStoreState").withIndex("by_owner", (q) => q.eq("ownerKey", ownerKey)).unique();
  },
});

export const setUserStoreState = mutation({
  args: {
    ownerKey: v.string(),
    currentStoreId: v.optional(v.id("stores")),
    compareStoreId: v.optional(v.id("stores")),
    lastLat: v.optional(v.number()),
    lastLng: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const existing = await ctx.db.query("userStoreState").withIndex("by_owner", (q) => q.eq("ownerKey", args.ownerKey)).unique();

    if (!existing) {
      return await ctx.db.insert("userStoreState", { ...args, updatedAt: now });
    }

    await ctx.db.patch(existing._id, { ...args, updatedAt: now });
    return existing._id;
  },
});
