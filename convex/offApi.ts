"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import { lookupBarcodeOnline, type BarcodeLookup } from "../lib/barcodeLookup";

/**
 * Look up a product by barcode in the public databases. Searching them by name
 * happens in the shopper's browser instead: see lib/publicSearch.ts.
 */
export const lookupBarcode = action({
  args: { barcode: v.string() },
  handler: async (_ctx, { barcode }): Promise<BarcodeLookup> => lookupBarcodeOnline(barcode),
});
