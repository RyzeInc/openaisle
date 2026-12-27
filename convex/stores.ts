import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { requireAdmin, resolveOwnerForWrite } from "./lib/auth";
import { toChainKey } from "../lib/receipt/shorthandNormalizer";

// ============ OVERPASS IMPORT TYPES ============

const overpassElementValidator = v.object({
  type: v.string(),
  id: v.number(),
  lat: v.optional(v.number()),
  lon: v.optional(v.number()),
  center: v.optional(v.object({
    lat: v.number(),
    lon: v.number(),
  })),
  tags: v.optional(v.object({
    name: v.optional(v.string()),
    brand: v.optional(v.string()),
    "addr:housenumber": v.optional(v.string()),
    "addr:street": v.optional(v.string()),
    "addr:city": v.optional(v.string()),
    "addr:state": v.optional(v.string()),
    "addr:postcode": v.optional(v.string()),
    "addr:country": v.optional(v.string()),
    "addr:unit": v.optional(v.string()),
    phone: v.optional(v.string()),
    website: v.optional(v.string()),
    opening_hours: v.optional(v.string()),
    shop: v.optional(v.string()),
    branch: v.optional(v.string()),
    ref: v.optional(v.string()),
  })),
});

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

export const getUserStoreState = internalQuery({
  args: { ownerKey: v.string() },
  handler: async (ctx, { ownerKey }) => {
    return await ctx.db.query("userStoreState").withIndex("by_owner", (q) => q.eq("ownerKey", ownerKey)).unique();
  },
});

export const setUserStoreState = internalMutation({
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

// ============ OVERPASS IMPORT ============

/** Import store locations from Overpass API JSON data */
export const importOverpassLocations = mutation({
  args: {
    elements: v.array(v.any()),
    defaultStoreName: v.optional(v.string()),
  },
  handler: async (ctx, { elements, defaultStoreName }) => {
    await requireAdmin(ctx);
    const now = Date.now();
    const results = {
      imported: 0,
      skipped: 0,
      errors: [] as string[],
      storeIds: [] as string[],
    };

    for (const element of elements) {
      try {
        // Extract coordinates - nodes have lat/lon directly, ways/relations have center
        const lat = element.lat ?? element.center?.lat;
        const lon = element.lon ?? element.center?.lon;
        
        if (!lat || !lon) {
          results.skipped++;
          results.errors.push(`Element ${element.id}: Missing coordinates`);
          continue;
        }

        const tags = element.tags || {};
        
        // Build address from components
        const addressParts: string[] = [];
        if (tags["addr:housenumber"]) addressParts.push(tags["addr:housenumber"]);
        if (tags["addr:unit"]) addressParts.push(`Unit ${tags["addr:unit"]}`);
        if (tags["addr:street"]) addressParts.push(tags["addr:street"]);
        if (tags["addr:city"]) addressParts.push(tags["addr:city"]);
        if (tags["addr:state"]) addressParts.push(tags["addr:state"]);
        if (tags["addr:postcode"]) addressParts.push(tags["addr:postcode"]);
        
        const address = addressParts.join(", ") || undefined;
        
        // Determine store/chain name
        const brandName = tags.brand || tags.name;
        const storeName = defaultStoreName || tags.name || tags.brand || "Unknown Store";
        
        // Check for existing store at same location (within ~50m)
        const existingStores = await ctx.db.query("stores")
          .withIndex("by_kind", (q) => q.eq("kind", "location"))
          .collect();
        
        const isDuplicate = existingStores.some((s) => {
          if (!s.lat || !s.lng) return false;
          const latDiff = Math.abs(s.lat - lat);
          const lonDiff = Math.abs(s.lng - lon);
          // Roughly 50m at equator
          return latDiff < 0.0005 && lonDiff < 0.0005;
        });
        
        if (isDuplicate) {
          results.skipped++;
          results.errors.push(`Element ${element.id}: Duplicate location (${storeName})`);
          continue;
        }
        
        // Find or create the chain
        let chainSlug = (brandName || storeName).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        if (!chainSlug) chainSlug = "unknown";
        
        const chain = await ctx.db.query("storeChains")
          .withIndex("by_slug", (q) => q.eq("slug", chainSlug))
          .unique();
        
        let chainId;
        if (!chain) {
          chainId = await ctx.db.insert("storeChains", {
            name: brandName || storeName,
            slug: chainSlug,
            createdAt: now,
          });
        } else {
          chainId = chain._id;
        }
        
        // Create the store location (persist discrete fields for region auto-assignment)
        const storeId = await ctx.db.insert("stores", {
          chainId,
          name: storeName,
          kind: "location",
          address,
          city: tags["addr:city"] || undefined,
          state: tags["addr:state"] || undefined,
          zipCode: tags["addr:postcode"] || undefined,
          lat,
          lng: lon,
          createdAt: now,
        });
        
        results.imported++;
        results.storeIds.push(storeId);
        
      } catch (err) {
        results.errors.push(`Element ${element.id}: ${err instanceof Error ? err.message : "Unknown error"}`);
      }
    }
    
    return results;
  },
});

/** Add a manually entered store location */
export const addManualLocation = mutation({
  args: {
    chainName: v.string(),
    storeName: v.string(),
    address: v.string(),
    city: v.string(),
    state: v.string(),
    zipCode: v.string(),
    lat: v.number(),
    lng: v.number(),
  },
  handler: async (ctx, { chainName, storeName, address, city, state, zipCode, lat, lng }) => {
    await requireAdmin(ctx);
    const now = Date.now();

    try {
      // Build full address
      const fullAddress = `${address}, ${city}, ${state} ${zipCode}`;

      // Check for existing store at same location (within ~50m)
      const existingStores = await ctx.db.query("stores")
        .withIndex("by_kind", (q) => q.eq("kind", "location"))
        .collect();
      
      const isDuplicate = existingStores.some((s) => {
        if (!s.lat || !s.lng) return false;
        const latDiff = Math.abs(s.lat - lat);
        const lonDiff = Math.abs(s.lng - lng);
        // Roughly 50m at equator
        return latDiff < 0.0005 && lonDiff < 0.0005;
      });
      
      if (isDuplicate) {
        return {
          success: false,
          error: "A store already exists at this location",
        };
      }

      // Find or create the chain
      let chainSlug = chainName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      if (!chainSlug) chainSlug = "unknown";
      
      const chain = await ctx.db.query("storeChains")
        .withIndex("by_slug", (q) => q.eq("slug", chainSlug))
        .unique();
      
      let chainId;
      if (!chain) {
        chainId = await ctx.db.insert("storeChains", {
          name: chainName,
          slug: chainSlug,
          createdAt: now,
        });
      } else {
        chainId = chain._id;
      }

      // Create the store location (persist discrete city/state/zip for region auto-assignment)
      const storeId = await ctx.db.insert("stores", {
        chainId,
        name: storeName,
        kind: "location",
        address: fullAddress,
        city,
        state,
        zipCode,
        lat,
        lng,
        createdAt: now,
      });

      return {
        success: true,
        storeId,
      };
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error ? err.message : "Unknown error",
      };
    }
  },
});

/** List all store locations (kind="location") with chain info */
export const listStoreLocations = query({
  args: {},
  handler: async (ctx) => {
    const stores = await ctx.db.query("stores")
      .withIndex("by_kind", (q) => q.eq("kind", "location"))
      .collect();
    
    const chains = await ctx.db.query("storeChains").collect();
    const chainById = new Map(chains.map((c) => [c._id, c]));
    
    return stores.map((s) => ({
      ...s,
      chainName: chainById.get(s.chainId)?.name ?? "Unknown",
      chainSlug: chainById.get(s.chainId)?.slug ?? "unknown",
    }));
  },
});

/** List only visible store locations (kind="location" and not hidden) with chain info */
export const listVisibleStoreLocations = query({
  args: {},
  handler: async (ctx) => {
    const stores = await ctx.db.query("stores")
      .withIndex("by_kind", (q) => q.eq("kind", "location"))
      .collect();
    
    // Filter out hidden stores
    const visibleStores = stores.filter((s) => !s.hidden);
    
    const chains = await ctx.db.query("storeChains").collect();
    const chainById = new Map(chains.map((c) => [c._id, c]));
    
    return visibleStores.map((s) => ({
      ...s,
      chainName: chainById.get(s.chainId)?.name ?? "Unknown",
      chainSlug: chainById.get(s.chainId)?.slug ?? "unknown",
    }));
  },
});

/** Delete a store location */
export const deleteStoreLocation = mutation({
  args: { storeId: v.id("stores") },
  handler: async (ctx, { storeId }) => {
    await requireAdmin(ctx);
    const store = await ctx.db.get(storeId);
    if (!store) throw new Error("Store not found");
    if (store.kind !== "location") throw new Error("Can only delete location stores");
    
    await ctx.db.delete(storeId);
    return { ok: true };
  },
});

/** Update a store location */
export const updateStoreLocation = mutation({
  args: {
    storeId: v.id("stores"),
    name: v.optional(v.string()),
    address: v.optional(v.string()),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    hidden: v.optional(v.boolean()),
  },
  handler: async (ctx, { storeId, name, address, lat, lng, hidden }) => {
    await requireAdmin(ctx);
    const store = await ctx.db.get(storeId);
    if (!store) throw new Error("Store not found");
    if (store.kind !== "location") throw new Error("Can only update location stores");
    
    const updates: Partial<{ name: string; address: string; lat: number; lng: number; hidden: boolean }> = {};
    if (name !== undefined) updates.name = name;
    if (address !== undefined) updates.address = address;
    if (lat !== undefined) updates.lat = lat;
    if (lng !== undefined) updates.lng = lng;
    if (hidden !== undefined) updates.hidden = hidden;
    
    await ctx.db.patch(storeId, updates);
    return { ok: true };
  },
});

/** Hide or show a store location */
export const setStoreHidden = mutation({
  args: {
    storeId: v.id("stores"),
    hidden: v.boolean(),
  },
  handler: async (ctx, { storeId, hidden }) => {
    await requireAdmin(ctx);
    const store = await ctx.db.get(storeId);
    if (!store) throw new Error("Store not found");
    
    await ctx.db.patch(storeId, { hidden });
    return { ok: true, hidden };
  },
});

/** Bulk hide or show multiple store locations */
export const bulkSetStoresHidden = mutation({
  args: {
    storeIds: v.array(v.id("stores")),
    hidden: v.boolean(),
  },
  handler: async (ctx, { storeIds, hidden }) => {
    await requireAdmin(ctx);
    let updated = 0;
    for (const storeId of storeIds) {
      const store = await ctx.db.get(storeId);
      if (store) {
        await ctx.db.patch(storeId, { hidden });
        updated++;
      }
    }
    return { ok: true, updated, hidden };
  },
});

/** Delete all store locations (for reset/re-import) */
export const deleteAllStoreLocations = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const stores = await ctx.db.query("stores")
      .withIndex("by_kind", (q) => q.eq("kind", "location"))
      .collect();
    
    for (const store of stores) {
      await ctx.db.delete(store._id);
    }
    
    return { deleted: stores.length };
  },
});

const MAX_STORES_A_DAY = 5;

/**
 * A store we don't have yet, from the receipt it printed. Without this, prices
 * from there had nowhere to go but the wrong store.
 */
export const addFromReceipt = mutation({
  args: {
    ownerKey: v.optional(v.string()),
    name: v.string(),
    storeNumber: v.optional(v.string()),
    address: v.optional(v.string()),
    city: v.optional(v.string()),
    state: v.optional(v.string()),
    zipCode: v.optional(v.string()),
    phone: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const owner = await resolveOwnerForWrite(ctx, args.ownerKey);
    const now = Date.now();
    const tidy = (text?: string, max = 80) => text?.replace(/\s+/g, " ").trim().slice(0, max) || undefined;
    const name = tidy(args.name, 60);
    if (!name || !/\p{L}/u.test(name)) throw new Error("The store needs a name");
    const chainKey = toChainKey(name);

    const chains = await ctx.db.query("storeChains").collect();
    let chain = chains.find((c) => toChainKey(c.name) === chainKey);
    const locations = await ctx.db.query("stores").withIndex("by_kind", (q) => q.eq("kind", "location")).collect();
    const address = tidy(args.address, 120);
    const streetNumber = address?.match(/^\d+/)?.[0];
    const same = locations.find(
      (s) =>
        s.chainId === chain?._id &&
        !s.hidden &&
        ((!!args.storeNumber && s.storeNumber === args.storeNumber) ||
          (streetNumber ? s.address?.match(/^\d+/)?.[0] === streetNumber && (!args.zipCode || !s.zipCode || s.zipCode === args.zipCode) : !s.address)),
    );
    if (same) {
      if (same.lat === undefined) await ctx.scheduler.runAfter(0, internal.placeStores.place, { storeId: same._id });
      return { storeId: same._id, name: same.name, added: false };
    }

    const today = locations.filter((s) => s.addedBy && s.createdAt > now - 86_400_000);
    if (today.filter((s) => s.addedBy === owner.ownerKey).length >= MAX_STORES_A_DAY || today.length >= 50) {
      throw new Error("That's enough new stores for one day. Try again tomorrow.");
    }
    if (!chain) {
      const chainId = await ctx.db.insert("storeChains", { name, slug: chainKey, createdAt: now });
      chain = (await ctx.db.get(chainId))!;
    }
    const city = tidy(args.city);
    const zipCode = tidy(args.zipCode, 10);
    // One we've hidden still knows where that address is.
    const zipOf = (text?: string) => text?.match(/\b(\d{5})(?:-\d{4})?\s*$/)?.[1];
    const known = locations.find(
      (s) =>
        s.chainId === chain?._id && s.lat !== undefined && !!streetNumber && s.address?.match(/^\d+/)?.[0] === streetNumber && !!zipOf(zipCode) && zipOf(s.zipCode ?? s.address) === zipOf(zipCode),
    );
    const storeId = await ctx.db.insert("stores", {
      chainId: chain._id,
      name: city ? `${chain.name} ${city}` : chain.name,
      kind: "location",
      address: [address, city, [tidy(args.state, 2)?.toUpperCase(), tidy(args.zipCode, 10)].filter(Boolean).join(" ")].filter(Boolean).join(", ") || undefined,
      city,
      state: tidy(args.state, 2)?.toUpperCase(),
      zipCode,
      lat: known?.lat,
      lng: known?.lng,
      phone: tidy(args.phone, 20),
      storeNumber: tidy(args.storeNumber, 20),
      addedBy: owner.ownerKey,
      createdAt: now,
    });
    if (!known) await ctx.scheduler.runAfter(0, internal.placeStores.place, { storeId });
    return { storeId, name: city ? `${chain.name} ${city}` : chain.name, added: true };
  },
});

/**
 * Hides the made-up stores from testing, and keeps everything saved under them.
 * Run by scripts/after-deploy.sh. Pass `show: true` to bring them back.
 */
export const hideTestStores = internalMutation({
  args: { show: v.optional(v.boolean()) },
  handler: async (ctx, { show }) => {
    const chains = new Map((await ctx.db.query("storeChains").collect()).map((c) => [c._id, c.name]));
    const isTest = (name?: string) => /^test\s*(chain|store)?\s*\d*$/i.test(name?.trim() ?? "");
    const stores = (await ctx.db.query("stores").collect()).filter((s) => isTest(s.name) || isTest(chains.get(s.chainId)));
    for (const store of stores) await ctx.db.patch(store._id, { hidden: !show });
    return stores.map((s) => s.name);
  },
});
