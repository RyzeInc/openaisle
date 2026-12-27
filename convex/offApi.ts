"use node";

import { action, internalAction } from "./_generated/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { listingToSave, lookupBarcodeOnline, type BarcodeLookup } from "../lib/barcodeLookup";
import { normalizeBarcode } from "../lib/barcodeUtils";

/**
 * Look up a product by barcode in the public databases, and keep what they say,
 * so nobody has to ask them again. Searching them by name happens in the
 * shopper's browser instead: see lib/publicSearch.ts.
 */
export const lookupBarcode = action({
  args: { barcode: v.string() },
  handler: async (ctx, { barcode }): Promise<BarcodeLookup> => {
    const answer = await lookupBarcodeOnline(barcode);
    if (!answer.product) return answer;
    const upc = normalizeBarcode(barcode);
    const productId: Id<"products"> = await ctx.runMutation(internal.keepData.keepListing, listingToSave(answer.product, answer.source, upc));
    await ctx.scheduler.runAfter(0, internal.keep.keepProducts, { productIds: [productId] });
    return { ...answer, productId };
  },
});

/** For `products.upsertFromOFF`, which older pages still call. */
export const keepByBarcode = internalAction({
  args: { barcode: v.string() },
  handler: async (ctx, { barcode }): Promise<void> => {
    await ctx.runAction(api.offApi.lookupBarcode, { barcode });
  },
});
