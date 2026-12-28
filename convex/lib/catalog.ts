// convex/lib/catalog.ts
//
// Finding products by name, and giving them photos. Plain helpers, not
// callable from a client.

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { canonicalBrand } from "../../lib/brands";
import { knownAt } from "../../lib/knownNames";
import { hasNoBarcode, joinInitials } from "../../lib/productNames";

/** One name per brand. What it was called before is kept, and still searchable. */
export function tidyBrand({ brand, brandAsListed }: { brand?: string; brandAsListed?: string }) {
  const name = canonicalBrand(brand);
  return { brand: name, brandAsListed: name !== brand?.trim() ? brand?.trim() : brandAsListed };
}

/** What the search index reads. Set whenever a name, brand or barcode is. */
export function searchTextFor(product: { name?: string; brand?: string; brandAsListed?: string; upc: string }): string {
  const { name, brand, brandAsListed, upc } = product;
  // "e.l.f." has to be found by typing "elf" as well.
  const initials = brand && joinInitials(brand).trim() !== brand ? joinInitials(brand).trim() : undefined;
  return [name, brand, brandAsListed, initials, hasNoBarcode(upc) ? undefined : upc].filter(Boolean).join(" ");
}

const plain = (text: string) => joinInitials(text).toLowerCase().replace(/['’]/g, "");

const wordsIn = (text: string) =>
  plain(text).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w));

/** Names from store lists with every word in them, for a receipt from `chainKey`. */
export async function findKnownNames(ctx: QueryCtx, text: string, take: number, chainKey?: string): Promise<Doc<"knownNames">[]> {
  const words = wordsIn(text);
  if (words.length === 0) return [];
  const indexed = await ctx.db.query("knownNames").withSearchIndex("search_names", (q) => q.search("searchText", text)).take(100);
  return indexed.filter((k) => knownAt(k, chainKey) && words.every((w) => plain(k.searchText).includes(w))).slice(0, take);
}

/** Products with every word in their name or brand, "hills" and "Hill's" alike. */
export async function findInCatalog(
  ctx: QueryCtx | MutationCtx,
  text: string,
  take: number,
  { brand, productType }: { brand?: string; productType?: string } = {},
): Promise<Doc<"products">[]> {
  const words = wordsIn(text);
  if (words.length === 0) return [];
  const fits = (p: Doc<"products">) => {
    const inside = plain(searchTextFor(p));
    return (
      !!p.name &&
      p.moderationStatus !== "rejected" &&
      words.every((w) => inside.includes(w)) &&
      (!brand || p.brand === brand) &&
      (!productType || p.productType === productType)
    );
  };

  const indexed = await ctx.db
    .query("products")
    .withSearchIndex("search_products", (q) => q.search("searchText", text))
    .take(200);
  const found = indexed.filter(fits);
  if (found.length < take) {
    // Products saved before the index was kept up have no search text.
    const older = await ctx.db.query("products").take(1000);
    found.push(...older.filter((p) => !p.searchText && fits(p)));
  }
  return found.slice(0, take);
}

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/**
 * Gives a product a shopper's photo, if it has none. Accepted right away for
 * now; who added it is kept, so photos can be checked or limited later.
 */
export async function attachPhoto(
  ctx: MutationCtx,
  productId: Id<"products">,
  storageId: Id<"_storage">,
  ownerKey: string,
): Promise<string | undefined> {
  const product = await ctx.db.get(productId);
  if (!product || product.imageUrl || product.imageUrlSmall) return product?.imageUrl ?? product?.imageUrlSmall;
  const file = await ctx.db.system.get(storageId);
  if (!file || !file.contentType?.startsWith("image/") || file.size > MAX_PHOTO_BYTES) return undefined;
  const imageUrl = (await ctx.storage.getUrl(storageId)) ?? undefined;
  if (!imageUrl) return undefined;
  const now = Date.now();
  await ctx.db.patch(productId, {
    imageUrl,
    submittedImageStorageId: storageId,
    photoAddedBy: ownerKey,
    photoAddedAt: now,
    updatedAt: now,
  });
  return imageUrl;
}

/** Stores that don't show in the app. Their prices shouldn't either. */
export async function hiddenStoreIds(ctx: QueryCtx | MutationCtx): Promise<Set<Id<"stores">>> {
  const stores = await ctx.db.query("stores").collect();
  return new Set(stores.filter((s) => s.hidden).map((s) => s._id));
}
