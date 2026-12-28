import type { MutationCtx } from "../_generated/server";
import { isSameItem, standInFor } from "../../lib/knownNames";
import { searchTextFor } from "./catalog";

const DAY = 24 * 60 * 60 * 1000;

/**
 * A shopper scanned the barcode of something we only knew by name. The entry
 * they saved by name gets it, and keeps its prices, instead of a second one.
 */
export async function giveBarcode(
  ctx: MutationCtx,
  item: { upc: string; replacedUpc?: string; productName?: string; productBrand?: string },
): Promise<void> {
  const scanned = { name: item.productName, brand: item.productBrand };

  // The store's list learns it either way, and drops a barcode that was wrong.
  if (item.replacedUpc && item.replacedUpc !== item.upc) {
    const listed =
      (await ctx.db.query("knownNames").withIndex("by_key", (q) => q.eq("key", item.replacedUpc!)).unique()) ??
      (await ctx.db.query("knownNames").withIndex("by_upc", (q) => q.eq("upc", item.replacedUpc)).first());
    if (listed && listed.upcFrom !== "shopper" && isSameItem(listed, scanned)) {
      await ctx.db.patch(listed._id, { upc: item.upc, upcFrom: "shopper" });
    }
  }

  const standIn = standInFor(item);
  if (!standIn) return;
  const byName = await ctx.db.query("products").withIndex("by_upc", (q) => q.eq("upc", standIn)).unique();
  if (!byName || !isSameItem(byName, scanned)) return;

  // Looking the barcode up may have just made an entry for it. Without prices
  // it's only a listing, so what it says moves over.
  const listing = await ctx.db.query("products").withIndex("by_upc", (q) => q.eq("upc", item.upc)).unique();
  if (listing) {
    const priced = await ctx.db.query("priceObservations").withIndex("by_product_time", (q) => q.eq("productId", listing._id)).first();
    // Both have prices, or people may have it in a basket already: both stay.
    if (priced || Date.now() - listing.createdAt > DAY) return;
    await ctx.db.delete(listing._id);
  }
  const { _id, _creationTime, createdAt, ...details } = listing ?? ({} as Partial<NonNullable<typeof listing>>);
  const photo = byName.imageUrl ? { imageUrl: byName.imageUrl, imageUrlSmall: byName.imageUrlSmall } : {};
  const now = { ...details, ...photo, upc: item.upc, name: details.name ?? byName.name, brand: details.brand ?? byName.brand, sizeText: details.sizeText ?? byName.sizeText };
  await ctx.db.patch(byName._id, { ...now, searchText: searchTextFor({ ...now, brandAsListed: details.brandAsListed ?? byName.brandAsListed }), updatedAt: Date.now() });

  for (const row of await ctx.db.query("storeProducts").withIndex("by_product", (q) => q.eq("productId", byName._id)).collect()) {
    await ctx.db.patch(row._id, { upc: item.upc });
  }
}
