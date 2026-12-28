/** Adds a store's list of names, and the prices beside them. Run by scripts/add-names.mjs. */

import { v } from "convex/values";
import { internalMutation } from "./_generated/server";
import { normalizeBarcode } from "../lib/barcodeUtils";
import { canonicalBrand } from "../lib/brands";
import { nameKey } from "../lib/productNames";
import { receiptUnitPrice } from "../lib/receipt/receiptPrice";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { searchTextFor, tidyBrand } from "./lib/catalog";

/** Safe to run again: a name we have is kept, and only gets what it lacks. */
export const add = internalMutation({
  args: {
    chainKey: v.string(),
    names: v.array(v.object({ name: v.string(), brand: v.optional(v.string()), sizeText: v.optional(v.string()), upc: v.optional(v.string()) })),
  },
  handler: async (ctx, { chainKey, names }) => {
    const count = { added: 0, barcodes: 0, kept: 0 };
    for (const listed of names) {
      const item = { ...listed, brand: canonicalBrand(listed.brand), upc: listed.upc && normalizeBarcode(listed.upc) };
      const key = nameKey(item);
      const existing = await ctx.db.query("knownNames").withIndex("by_key", (q) => q.eq("key", key)).unique();
      const barcode = item.upc && !existing?.upc ? { upc: item.upc, upcFrom: "openfoodfacts" as const } : {};
      if (!existing) {
        const { name, brand, sizeText } = item;
        await ctx.db.insert("knownNames", { key, chainKey, name, brand, sizeText, ...barcode, searchText: searchTextFor({ name, brand, upc: key }), addedAt: Date.now() });
        count.added++;
      } else if (barcode.upc) {
        await ctx.db.patch(existing._id, barcode);
        count.barcodes++;
      } else count.kept++;
    }
    return count;
  },
});

/**
 * Prices from a store's own page, saved as that store's. Nobody earns points
 * for them. Safe to run again: the same page replaces what it said before, and
 * a newer price from a shopper always stays.
 */
export const addPrices = internalMutation({
  args: {
    storeId: v.id("stores"),
    observedAt: v.number(),
    items: v.array(
      v.object({
        name: v.string(),
        brand: v.optional(v.string()),
        sizeText: v.optional(v.string()),
        upc: v.optional(v.string()),
        /** In dollars. What everyone pays, so not the price for members. */
        price: v.number(),
        /** Before the sale, when there is one. */
        regularPrice: v.optional(v.number()),
        /** "lb" when it's sold by weight. */
        unit: v.optional(v.union(v.literal("lb"), v.literal("oz"), v.literal("kg"))),
      }),
    ),
  },
  handler: async (ctx, { storeId, observedAt, items }) => {
    const now = Date.now();
    const store = await ctx.db.get(storeId);
    if (!store) throw new Error("No such store");
    if (observedAt > now) throw new Error("That date hasn't been yet");
    const saveId = `store_page:${storeId}:${observedAt}`;
    const count = { added: 0, replaced: 0, newer: 0 };
    const listed: Id<"products">[] = [];

    for (const item of items) {
      const price = receiptUnitPrice({ totalPrice: item.price, regularPrice: item.regularPrice, unitPrice: item.price, quantity: 1, unit: item.unit ?? null, sizeText: item.sizeText ?? null, rawText: "" });
      if (!price) throw new Error(`No price for ${item.name}`);
      const { sizeText: observedSizeText, ...fields } = price;

      // A shopper may have scanned its barcode since.
      const key = nameKey({ ...item, brand: canonicalBrand(item.brand) });
      const known = await ctx.db.query("knownNames").withIndex("by_key", (q) => q.eq("key", key)).unique();
      const upc = known?.upc ?? (item.upc ? normalizeBarcode(item.upc) : key);
      const before = await ctx.db.query("products").withIndex("by_upc", (q) => q.eq("upc", upc)).unique();
      const details = {
        name: before?.name || item.name,
        ...tidyBrand({ brand: before?.brand || item.brand, brandAsListed: before?.brandAsListed }),
        sizeText: before?.sizeText || item.sizeText,
      };
      const searchText = searchTextFor({ ...details, upc });
      const productId = before?._id ?? (await ctx.db.insert("products", { upc, moderationStatus: "approved", createdAt: now, updatedAt: now }));
      await ctx.db.patch(productId, { ...details, searchText, updatedAt: now });
      if (upc !== key) listed.push(productId);

      const saved = (
        await ctx.db
          .query("priceObservations")
          .withIndex("by_store_product_time", (q) => q.eq("storeId", storeId).eq("productId", productId).eq("observedAt", observedAt))
          .collect()
      ).find((o) => o.saveId === saveId);
      const observation = {
        ownerKey: "store_page",
        storeId,
        productId,
        ...fields,
        observedSizeText,
        observedSizeNumeric: fields.sizeMin === fields.sizeMax ? fields.sizeMin : undefined,
        observedSizeUnit: fields.sizeUnit,
        matchConfidence: "high" as const,
        matchMethod: "store_page",
        source: "manual" as const,
        observedAt,
        saveId,
      };
      if (saved) await ctx.db.replace(saved._id, observation);
      else await ctx.db.insert("priceObservations", observation);
      count[saved ? "replaced" : "added"]++;

      const shown = await ctx.db.query("storeProducts").withIndex("by_store_product", (q) => q.eq("storeId", storeId).eq("productId", productId)).unique();
      if (shown && shown.observedAt > observedAt) {
        count.newer++;
        continue;
      }
      const none = { unitPriceCents: undefined, unitBasis: undefined, sizeMin: undefined, sizeMax: undefined, sizeUnit: undefined, promotionText: undefined, promotionEffectiveCents: undefined, promotion: undefined };
      const row = { ...none, ...fields, storeId, productId, upc, ...details, name: details.name, searchText, matchConfidence: "high" as const, observedAt, updatedAt: now };
      const { brandAsListed: _brandAsListed, ...snapshot } = row;
      if (shown) await ctx.db.patch(shown._id, snapshot);
      else await ctx.db.insert("storeProducts", snapshot);
    }

    if (listed.length) await ctx.scheduler.runAfter(0, internal.keep.keepProducts, { productIds: listed });
    return { ...count, store: [store.displayName ?? store.name, store.address].filter(Boolean).join(", ") };
  },
});
