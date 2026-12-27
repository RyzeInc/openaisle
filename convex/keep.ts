"use node";

/**
 * Makes a product ours once someone has found it: its details are saved, and
 * its photo is copied into our own storage. After that nobody else is asked
 * about it again. Whatever fails is tried again by crons.ts.
 */

import { internalAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import type { ActionCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { listingToSave, lookupOpenFacts } from "../lib/barcodeLookup";
import { isOpenPhoto } from "../lib/openPhotos";

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

async function keepOne(ctx: ActionCtx, productId: Id<"products">): Promise<void> {
  let product = await ctx.runQuery(internal.keepData.get, { productId });
  if (product?.needsFacts) {
    try {
      const listed = await lookupOpenFacts(product.upc);
      if (listed) await ctx.runMutation(internal.keepData.keepListing, listingToSave(listed, "openfoodfacts", product.upc));
      else await ctx.runMutation(internal.keepData.notListed, { productId });
      product = await ctx.runQuery(internal.keepData.get, { productId });
    } catch (err) {
      console.warn("[Keep] couldn't look up", product?.upc, String(err)); // Tried again tomorrow.
    }
  }
  if (!product?.needsPhoto || !product.photo) return;

  const from = product.photo;
  let storageId: Id<"_storage"> | undefined;
  try {
    const response = await fetch(from, {
      signal: AbortSignal.timeout(15_000),
      headers: { "User-Agent": "OpenAisle - Web - Version 1.0 - https://openaisle.app" },
    });
    const type = response.headers.get("content-type") ?? "";
    if (!response.ok || !type.startsWith("image/") || !isOpenPhoto(response.url)) throw new Error(`${response.status} ${type}`);
    const photo = await response.blob();
    if (photo.size === 0 || photo.size > MAX_PHOTO_BYTES) throw new Error(`${photo.size} bytes`);
    storageId = await ctx.storage.store(photo);
  } catch (err) {
    console.warn("[Keep] couldn't copy the photo of", product.upc, String(err));
  }
  await ctx.runMutation(internal.keepData.photoCopied, { productId, from, storageId });
}

export const keepProducts = internalAction({
  args: { productIds: v.array(v.id("products")) },
  handler: async (ctx, { productIds }) => {
    for (const productId of productIds) {
      await keepOne(ctx, productId);
      await new Promise((resolve) => setTimeout(resolve, 700)); // They allow 100 a minute.
    }
  },
});

/** Everything still missing, a stretch at a time. */
export const finishKeeping = internalAction({
  args: {},
  handler: async (ctx): Promise<{ found: number; asked: number }> => {
    const all = await ctx.runQuery(internal.keepData.unfinished, {});
    const some = all.slice(0, 200);
    for (let i = 0; i < some.length; i += 50) {
      await ctx.scheduler.runAfter(i * 2500, internal.keep.keepProducts, { productIds: some.slice(i, i + 50) });
    }
    return { found: all.length, asked: some.length };
  },
});
