/**
 * Database half of keep.ts: products, once found, become ours for good.
 */

import { internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { searchTextFor, tidyBrand } from "./lib/catalog";
import { listingFields } from "./lib/listing";
import { hasNoBarcode } from "../lib/productNames";
import { isOpenPhoto } from "../lib/openPhotos";

const MAX_PHOTO_TRIES = 5;

const needsPhoto = (p: Doc<"products">) => isOpenPhoto(p.imageUrl ?? p.imageUrlSmall) && (p.photoCopyTries ?? 0) < MAX_PHOTO_TRIES;
/** Saved by a shopper, and never looked up. Stand-ins for a barcode can't be. */
const needsFacts = (p: Doc<"products">) => !!p.name && !p.source && !p.askedOutsideAt && !hasNoBarcode(p.upc) && /^\d{8,14}$/.test(p.upc);

export const get = internalQuery({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    const p = await ctx.db.get(productId);
    return p && { upc: p.upc, photo: p.imageUrl ?? p.imageUrlSmall, needsPhoto: needsPhoto(p), needsFacts: needsFacts(p) };
  },
});

export const unfinished = internalQuery({
  args: {},
  handler: async (ctx) => {
    const products = await ctx.db.query("products").order("desc").take(3000);
    return products.filter((p) => needsPhoto(p) || needsFacts(p)).map((p) => p._id);
  },
});

/**
 * Saves what a public database lists. A product we already have only gets its
 * blanks filled in: what shoppers settled on stays.
 */
export const keepListing = internalMutation({
  args: listingFields,
  handler: async (ctx, listing) => {
    const args = { ...listing, ...tidyBrand(listing) };
    const now = Date.now();
    const existing = await ctx.db.query("products").withIndex("by_upc", (q) => q.eq("upc", args.upc)).unique();
    if (!existing) {
      return await ctx.db.insert("products", {
        ...args,
        searchText: searchTextFor(args),
        askedOutsideAt: now,
        createdAt: now,
        updatedAt: now,
      });
    }
    const blanks = Object.fromEntries(
      Object.entries(args).filter(([field, value]) => value !== undefined && existing[field as keyof Doc<"products">] === undefined),
    ) as Partial<typeof args>;
    // A small picture of the listing would hide the shopper's own photo.
    if (existing.imageUrl) delete blanks.imageUrlSmall;
    if (existing.brand) delete blanks.brandAsListed;
    await ctx.db.patch(existing._id, {
      ...blanks,
      searchText: searchTextFor({ name: existing.name ?? args.name, brand: existing.brand ?? args.brand, brandAsListed: existing.brand ? existing.brandAsListed : args.brandAsListed, upc: args.upc }),
      askedOutsideAt: now,
      updatedAt: now,
    });
    return existing._id;
  },
});

/** Everyone was asked and nobody lists it. The shopper's name is all there is. */
export const notListed = internalMutation({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    await ctx.db.patch(productId, { askedOutsideAt: Date.now() });
  },
});

export const photoCopied = internalMutation({
  args: { productId: v.id("products"), from: v.string(), storageId: v.optional(v.id("_storage")) },
  handler: async (ctx, { productId, from, storageId }) => {
    const product = await ctx.db.get(productId);
    const stillNeeded = product && (product.imageUrl ?? product.imageUrlSmall) === from;
    if (!storageId || !stillNeeded) {
      if (storageId) await ctx.storage.delete(storageId);
      if (product) await ctx.db.patch(productId, { photoCopyTries: (product.photoCopyTries ?? 0) + 1 });
      return;
    }
    const imageUrl = (await ctx.storage.getUrl(storageId)) ?? from;
    await ctx.db.patch(productId, { imageUrl, imageUrlSmall: imageUrl, imageUrlOriginal: product.imageUrlOriginal ?? from, photoCopyId: storageId });
  },
});
