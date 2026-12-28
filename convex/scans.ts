import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { attachPhoto, searchTextFor, tidyBrand } from "./lib/catalog";
import { giveBarcode } from "./lib/giveBarcode";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { resolveOwnerForRead, resolveOwnerForWrite } from "./lib/auth";
import { isOpenPhoto } from "../lib/openPhotos";
import { isSameReceipt } from "../lib/receipt/sameReceipt";
import { recordContribution } from "./lib/contributions";
import { promotionFields, receiptLineFields, tagDetailFields } from "./lib/priceFields";

/** Looks up what's still missing and copies the photo, after the save. */
async function finishKeeping(ctx: MutationCtx, productIds: Id<"products">[]) {
  if (productIds.length) await ctx.scheduler.runAfter(0, internal.keep.keepProducts, { productIds: [...new Set(productIds)] });
}

/**
 * Confirm a shelf scan / update price:
 * - upserts product by UPC
 * - stores a price observation tied to store
 * - optionally adds/increments item in the user's active basket
 */
export const confirmShelfScan = mutation({
  args: {
    // Only honoured for signed-out callers, and only in `anon_*` form.
    // Signed-in callers have their identity derived server-side.
    ownerKey: v.optional(v.string()),
    /** Made on the phone. The same save sent twice only counts once. */
    saveId: v.optional(v.string()),
    storeId: v.id("stores"),
    upc: v.string(),

    // Price fields (enhanced)
    priceCents: v.number(),
    priceBasis: v.string(), // "each", "lb", "oz", etc.
    unitPriceCents: v.optional(v.number()),
    unitBasis: v.optional(v.string()),

    // Range-weight items
    sizeMin: v.optional(v.number()),
    sizeMax: v.optional(v.number()),
    sizeUnit: v.optional(v.string()),

    // Promotions
    promotionText: v.optional(v.string()),
    promotionEffectiveCents: v.optional(v.number()),
    promotion: v.optional(promotionFields),

    // Everything else the tag printed
    tagDetails: v.optional(tagDetailFields),

    // The product as the shopper saw it. Fills blanks, never overwrites.
    productName: v.optional(v.string()),
    productBrand: v.optional(v.string()),
    productSizeText: v.optional(v.string()),

    // Match confidence
    matchConfidence: v.optional(v.union(v.literal("high"), v.literal("medium"), v.literal("low"))),
    matchMethod: v.optional(v.string()),

    // Optional metadata
    isStoreBrand: v.optional(v.boolean()),
    evidencePhotoUrl: v.optional(v.string()),
    /**
     * Shelf-tag photo the shopper attached in the confirm sheet. The server
     * resolves it to a URL so clients never mint storage URLs themselves.
     */
    evidenceStorageId: v.optional(v.id("_storage")),

    // Optional: add to basket
    addToBasket: v.optional(v.boolean()),
    quantity: v.optional(v.number()),
    estimatedWeight: v.optional(v.number()), // for variable-weight items
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const fallbackName = `UPC ${args.upc}`;
    const owner = await resolveOwnerForWrite(ctx, args.ownerKey);

    if (args.saveId) {
      const saved = await ctx.db.query("priceObservations").withIndex("by_saveId", (q) => q.eq("saveId", args.saveId)).first();
      if (saved) return { ok: true, productId: saved.productId, basketId: undefined, pointsEarned: 0 };
    }

    const evidencePhotoUrl =
      args.evidencePhotoUrl ??
      (args.evidenceStorageId
        ? ((await ctx.storage.getUrl(args.evidenceStorageId)) ?? undefined)
        : undefined);

    // 1) Upsert product
    const existingProduct = await ctx.db.query("products").withIndex("by_upc", (q) => q.eq("upc", args.upc)).unique();
    const productId =
      existingProduct?._id ??
      (await ctx.db.insert("products", {
        upc: args.upc,
        createdAt: now,
        updatedAt: now,
      }));

    const known = {
      name: existingProduct?.name || args.productName,
      ...tidyBrand({ brand: existingProduct?.brand || args.productBrand, brandAsListed: existingProduct?.brandAsListed }),
      sizeText: existingProduct?.sizeText || args.productSizeText,
    };
    if (
      known.name !== existingProduct?.name ||
      known.brand !== existingProduct?.brand ||
      known.sizeText !== existingProduct?.sizeText
    ) {
      await ctx.db.patch(productId, { ...known, searchText: searchTextFor({ ...known, upc: args.upc }), updatedAt: now });
    }
    await finishKeeping(ctx, [productId]);

    const product = await ctx.db.get(productId);
    const name = product?.name ?? fallbackName;
    const brand = product?.brand ?? undefined;
    const sizeText = product?.sizeText ?? undefined;
    const searchText = searchTextFor({ name, brand, brandAsListed: product?.brandAsListed, upc: args.upc });

    // 2) Record observation with enhanced fields
    await ctx.db.insert("priceObservations", {
      ownerKey: owner.ownerKey,
      storeId: args.storeId,
      productId,
      catalogItemId: undefined,

      priceCents: args.priceCents,
      priceBasis: args.priceBasis,
      unitPriceCents: args.unitPriceCents,
      unitBasis: args.unitBasis,

      sizeMin: args.sizeMin,
      sizeMax: args.sizeMax,
      sizeUnit: args.sizeUnit,

      promotionText: args.promotionText,
      promotionEffectiveCents: args.promotionEffectiveCents,
      promotion: args.promotion,
      tagDetails: args.tagDetails,
      observedSizeText: args.tagDetails?.sizeText,
      observedSizeNumeric: args.sizeMin === args.sizeMax ? args.sizeMin : undefined,
      observedSizeUnit: args.sizeUnit,

      matchConfidence: args.matchConfidence,
      matchMethod: args.matchMethod,

      evidencePhotoUrl,

      source: "scan",
      observedAt: now,
      saveId: args.saveId,
    });

    // 2b) Update latest per-store snapshot
    const existingStoreProduct = await ctx.db
      .query("storeProducts")
      .withIndex("by_store_product", (q) => q.eq("storeId", args.storeId).eq("productId", productId))
      .unique();

    const storeProductData = {
      storeId: args.storeId,
      productId,
      upc: args.upc,
      name,
      brand,
      sizeText,
      searchText,
      isStoreBrand: args.isStoreBrand,
      priceCents: args.priceCents,
      priceBasis: args.priceBasis,
      unitPriceCents: args.unitPriceCents,
      unitBasis: args.unitBasis,
      sizeMin: args.sizeMin,
      sizeMax: args.sizeMax,
      sizeUnit: args.sizeUnit,
      promotionText: args.promotionText,
      promotionEffectiveCents: args.promotionEffectiveCents,
      promotion: args.promotion,
      matchConfidence: args.matchConfidence,
      observedAt: now,
      updatedAt: now,
    };

    if (!existingStoreProduct) {
      await ctx.db.insert("storeProducts", storeProductData);
    } else {
      // Update existing storeProduct - omit immutable fields (storeId, productId, upc)
      await ctx.db.patch(existingStoreProduct._id, {
        name,
        brand,
        sizeText,
        searchText,
        isStoreBrand: args.isStoreBrand,
        priceCents: args.priceCents,
        priceBasis: args.priceBasis,
        unitPriceCents: args.unitPriceCents,
        unitBasis: args.unitBasis,
        sizeMin: args.sizeMin,
        sizeMax: args.sizeMax,
        sizeUnit: args.sizeUnit,
        promotionText: args.promotionText,
        promotionEffectiveCents: args.promotionEffectiveCents,
        promotion: args.promotion,
        matchConfidence: args.matchConfidence,
        observedAt: now,
        updatedAt: now,
      });
    }

    // 3) Optionally add to basket
    let basketId: Id<"baskets"> | undefined;
    
    if (args.addToBasket) {
      // Ensure active basket
      let basket = await ctx.db.query("baskets").withIndex("by_owner", (q) => q.eq("ownerKey", owner.ownerKey)).first();
      if (!basket) {
        const newBasketId = await ctx.db.insert("baskets", {
          ownerKey: owner.ownerKey,
          name: "Basket", 
          createdAt: now, 
          updatedAt: now 
        });
        basket = await ctx.db.get(newBasketId);
        if (!basket) throw new Error("Failed to create basket");
      } else {
        await ctx.db.patch(basket._id, { updatedAt: now });
      }
      
      basketId = basket._id;

      // Add/increment basket item
      const quantity = args.quantity ?? 1;
      const existingLine = await ctx.db
        .query("basketItems")
        .withIndex("by_basket_product", (q) => q.eq("basketId", basket!._id).eq("productId", productId))
        .unique();

      if (!existingLine) {
        await ctx.db.insert("basketItems", {
          basketId: basket._id,
          productId,
          catalogItemId: undefined,
          quantity,
          quantityUnit: args.priceBasis === "lb" || args.priceBasis === "kg" ? args.priceBasis : "ea",
          estimatedWeight: args.estimatedWeight,
          addedAt: now,
          updatedAt: now,
        });
      } else {
        await ctx.db.patch(existingLine._id, {
          quantity: existingLine.quantity + quantity,
          estimatedWeight: args.estimatedWeight ?? existingLine.estimatedWeight,
          updatedAt: now,
        });
      }
    }

    // 4) Track contribution for achievements/badges
    const pointsEarned = await recordContribution(ctx, owner, {
      type: existingProduct ? "price_scan" : "new_product",
      referenceId: `${args.storeId}:${productId}`,
      hasPhoto: !!evidencePhotoUrl,
    });

    return { ok: true, productId, basketId, pointsEarned };
  },
});

// Note: To save a price without adding to basket, call confirmShelfScan with addToBasket: false

type UnitAndSize = {
  unitPriceCents?: number;
  unitBasis?: string;
  sizeMin?: number;
  sizeMax?: number;
  sizeUnit?: string;
};

/**
 * Receipts rarely print a size, so what a shelf tag told us earlier is kept.
 * The unit price moves with the price: same package, new price.
 */
function receiptUnitAndSize(
  item: UnitAndSize & { priceCents: number },
  priceBasis: string,
  before: (UnitAndSize & { priceCents: number; priceBasis?: string }) | null,
): UnitAndSize {
  if (item.unitPriceCents !== undefined || item.sizeMin !== undefined || !before) {
    const { unitPriceCents, unitBasis, sizeMin, sizeMax, sizeUnit } = item;
    return { unitPriceCents, unitBasis, sizeMin, sizeMax, sizeUnit };
  }
  const { unitBasis, sizeMin, sizeMax, sizeUnit } = before;
  const sameBasis = (before.priceBasis ?? "each") === priceBasis && before.priceCents > 0;
  return {
    unitPriceCents:
      before.unitPriceCents !== undefined && sameBasis
        ? Math.round((before.unitPriceCents * item.priceCents * 100) / before.priceCents) / 100
        : undefined,
    unitBasis: sameBasis ? unitBasis : undefined,
    sizeMin,
    sizeMax,
    sizeUnit,
  };
}

/**
 * Confirm a receipt scan with multiple items
 * Batch saves all validated receipt items as price observations
 */
export const confirmReceiptScan = mutation({
  args: {
    // See confirmShelfScan: honoured only for signed-out `anon_*` callers.
    ownerKey: v.optional(v.string()),
    storeId: v.id("stores"),
    items: v.array(v.object({
      upc: v.string(),
      productName: v.optional(v.string()),
      productBrand: v.optional(v.string()),
      productSizeText: v.optional(v.string()),
      // What the listing it was matched to says, kept with it.
      imageUrl: v.optional(v.string()),
      categories: v.optional(v.array(v.string())),
      /** The shopper typed the name, so it replaces an earlier unlisted one. */
      nameCorrected: v.optional(v.boolean()),
      /** The shopper's photo, for a product without one. */
      photoStorageId: v.optional(v.id("_storage")),
      priceCents: v.number(),
      priceBasis: v.optional(v.string()),
      // A sale or member price, e.g. "Savings with Prime".
      promotionText: v.optional(v.string()),
      promotionEffectiveCents: v.optional(v.number()),
      promotion: v.optional(promotionFields),
      unitPriceCents: v.optional(v.number()),
      unitBasis: v.optional(v.string()),
      sizeText: v.optional(v.string()),
      sizeMin: v.optional(v.number()),
      sizeMax: v.optional(v.number()),
      sizeUnit: v.optional(v.string()),
      quantity: v.optional(v.number()),
      matchConfidence: v.optional(v.union(v.literal("high"), v.literal("medium"), v.literal("low"))),
      matchMethod: v.optional(v.string()),
      /** What we'd matched it to, before the shopper scanned this barcode. */
      replacedUpc: v.optional(v.string()),
    })),
    receiptDate: v.optional(v.number()),
    receiptImageUrl: v.optional(v.string()),
    batchId: v.string(),

    /**
     * Receipt-level metadata, persisted to the `receipts` table.
     *
     * Previously the app parsed all of this and then discarded it on save,
     * leaving price observations with no provenance. The geographic fields in
     * particular are what make cross-city/county/state comparison possible.
     */
    receiptMeta: v.optional(
      v.object({
        storeName: v.optional(v.string()),
        storeNumber: v.optional(v.string()),
        storeAddress: v.optional(v.string()),
        city: v.optional(v.string()),
        state: v.optional(v.string()),
        zipCode: v.optional(v.string()),
        chainKey: v.optional(v.string()),

        receiptTime: v.optional(v.string()),

        printedReceiptNumber: v.optional(v.string()),
        transactionId: v.optional(v.string()),
        receiptBarcode: v.optional(v.string()),
        laneNumber: v.optional(v.string()),
        storePhone: v.optional(v.string()),
        // Sent by older versions of the app. Personal, so not saved.
        cashierName: v.optional(v.string()),
        loyaltyId: v.optional(v.string()),
        lines: v.optional(v.array(receiptLineFields)),

        subtotalCents: v.optional(v.number()),
        taxCents: v.optional(v.number()),
        totalCents: v.optional(v.number()),
        totalSavingsCents: v.optional(v.number()),
        paymentMethod: v.optional(v.string()),

        itemCountPrinted: v.optional(v.number()),
        itemCountParsed: v.optional(v.number()),

        captureMode: v.optional(v.string()),
        ocrEngine: v.optional(v.string()),
        llmModel: v.optional(v.string()),
        overallConfidence: v.optional(v.string()),
        parseWarnings: v.optional(v.array(v.string())),
      })
    ),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const savedItems: Array<{ productId: Id<"products">; upc: string }> = [];
    const owner = await resolveOwnerForWrite(ctx, args.ownerKey);

    // The same receipt again: a retry, or the shopper going over it once more.
    // What it saved the first time makes way for this.
    const existingReceipt = await ctx.db.query("receipts").withIndex("by_batchId", (q) => q.eq("batchId", args.batchId)).unique();
    if (existingReceipt && existingReceipt.ownerKey !== owner.ownerKey) throw new Error("That receipt was saved by someone else");
    if (existingReceipt) await removeReceiptPrices(ctx, existingReceipt);

    for (const item of args.items) {
      await giveBarcode(ctx, item);

      // 1) Upsert product
      const existingProduct = await ctx.db
        .query("products")
        .withIndex("by_upc", (q) => q.eq("upc", item.upc))
        .unique();
      
      const productId = existingProduct?._id ??
        (await ctx.db.insert("products", {
          upc: item.upc,
          createdAt: now,
          updatedAt: now,
        }));

      // Blanks are filled in. Only an unlisted product can be renamed.
      const rename =
        item.nameCorrected &&
        (!existingProduct?.source || existingProduct.namedByShopper) &&
        existingProduct?.moderationStatus !== "approved";
      const pick = (ours?: string, theirs?: string) => (rename ? theirs || ours : ours || theirs);
      const known = {
        name: pick(existingProduct?.name, item.productName),
        ...tidyBrand({ brand: pick(existingProduct?.brand, item.productBrand), brandAsListed: existingProduct?.brandAsListed }),
        sizeText: pick(existingProduct?.sizeText, item.productSizeText),
      };
      await ctx.db.patch(productId, {
        ...known,
        // Only photos we may copy. The copy is made right after.
        imageUrl: existingProduct?.imageUrl ?? (isOpenPhoto(item.imageUrl) ? item.imageUrl : undefined),
        categories: existingProduct?.categories ?? item.categories?.slice(0, 12).map((c) => c.slice(0, 80)),
        namedByShopper: existingProduct?.namedByShopper || item.nameCorrected || undefined,
        searchText: searchTextFor({ ...known, upc: item.upc }),
        updatedAt: now,
      });
      if (item.photoStorageId) await attachPhoto(ctx, productId, item.photoStorageId, owner.ownerKey);

      const product = await ctx.db.get(productId);
      const name = product?.name || item.productName || `UPC ${item.upc}`;
      const brand = product?.brand;
      const sizeText = product?.sizeText;
      const searchText = searchTextFor({ name, brand, brandAsListed: product?.brandAsListed, upc: item.upc });
      
      // 2) Record observation
      await ctx.db.insert("priceObservations", {
        ownerKey: owner.ownerKey,
        storeId: args.storeId,
        productId,
        catalogItemId: undefined,
        priceCents: item.priceCents,
        priceBasis: item.priceBasis || "each",
        unitPriceCents: item.unitPriceCents,
        unitBasis: item.unitBasis,
        sizeMin: item.sizeMin,
        sizeMax: item.sizeMax,
        sizeUnit: item.sizeUnit,
        observedSizeText: item.sizeText,
        observedSizeNumeric: item.sizeMin === item.sizeMax ? item.sizeMin : undefined,
        observedSizeUnit: item.sizeUnit,
        promotionText: item.promotionText,
        promotionEffectiveCents: item.promotionEffectiveCents,
        promotion: item.promotion,
        matchConfidence: item.matchConfidence,
        matchMethod: item.matchMethod || "receipt_ocr",
        evidencePhotoUrl: args.receiptImageUrl,
        source: "receipt_scan",
        observedAt: args.receiptDate || now,
        saveId: args.batchId,
      });
      
      // 3) Update storeProducts snapshot
      const existingStoreProduct = await ctx.db
        .query("storeProducts")
        .withIndex("by_store_product", (q) => 
          q.eq("storeId", args.storeId).eq("productId", productId)
        )
        .unique();
      
      // storeId/productId/upc identify the row and are required by the schema.
      // Patching them to `undefined` REMOVES them in Convex, which failed schema
      // validation and aborted the whole receipt — so a receipt containing any
      // already-recorded item could never be saved twice. Keep them out of the
      // patch entirely.
      const observedAt = args.receiptDate || now;
      const priceBasis = item.priceBasis || "each";
      const mutableStoreProductData = {
        name,
        brand,
        sizeText,
        searchText,
        isStoreBrand: existingStoreProduct?.isStoreBrand ?? false,
        priceCents: item.priceCents,
        priceBasis,
        ...receiptUnitAndSize(item, priceBasis, existingStoreProduct),
        promotionText: item.promotionText,
        promotionEffectiveCents: item.promotionEffectiveCents,
        promotion: item.promotion,
        matchConfidence: item.matchConfidence,
        observedAt,
        updatedAt: now,
      };

      if (!existingStoreProduct) {
        await ctx.db.insert("storeProducts", {
          storeId: args.storeId,
          productId,
          upc: item.upc,
          ...mutableStoreProductData,
        });
      } else if (observedAt >= existingStoreProduct.observedAt) {
        // An old receipt is history. It never replaces a newer price.
        await ctx.db.patch(existingStoreProduct._id, mutableStoreProductData);
      }

      savedItems.push({ productId, upc: item.upc });
    }

    // 4) Persist the receipt itself. Idempotent on batchId so a retried
    // submission updates rather than duplicating the record.
    const meta = args.receiptMeta;
    const parsedCount = meta?.itemCountParsed ?? savedItems.length;
    const printedCount = meta?.itemCountPrinted;

    const receiptRow = {
      ownerKey: owner.ownerKey,
      storeId: args.storeId,
      batchId: args.batchId,

      storeName: meta?.storeName,
      storeNumber: meta?.storeNumber,
      storeAddress: meta?.storeAddress,
      city: meta?.city,
      state: meta?.state,
      zipCode: meta?.zipCode,
      chainKey: meta?.chainKey,

      receiptDate: args.receiptDate,
      receiptTime: meta?.receiptTime,
      scannedAt: now,

      printedReceiptNumber: meta?.printedReceiptNumber,
      transactionId: meta?.transactionId,
      receiptBarcode: meta?.receiptBarcode,
      laneNumber: meta?.laneNumber,
      storePhone: meta?.storePhone,
      lines: meta?.lines,

      subtotalCents: meta?.subtotalCents,
      taxCents: meta?.taxCents,
      totalCents: meta?.totalCents,
      totalSavingsCents: meta?.totalSavingsCents,
      paymentMethod: meta?.paymentMethod,

      itemCountPrinted: printedCount,
      itemCountParsed: parsedCount,
      itemCountSaved: savedItems.length,
      // The receipt states its own tally, so a mismatch is objective evidence
      // a line was dropped — surfaced for review rather than silently ignored.
      countMismatch:
        printedCount != null ? printedCount !== parsedCount : undefined,

      captureMode: meta?.captureMode ?? "live",
      ocrEngine: meta?.ocrEngine,
      llmModel: meta?.llmModel,
      overallConfidence: meta?.overallConfidence,
      parseWarnings: meta?.parseWarnings,
      imageUrl: args.receiptImageUrl,
    };

    await finishKeeping(ctx, savedItems.map((i) => i.productId));

    let receiptId;
    if (existingReceipt) {
      await ctx.db.patch(existingReceipt._id, receiptRow);
      receiptId = existingReceipt._id;
    } else {
      receiptId = await ctx.db.insert("receipts", receiptRow);
    }

    // 5) Track contribution — once per receipt, keyed on batchId so a retried
    // submission of the same receipt doesn't award twice.
    let pointsEarned = 0;
    if (savedItems.length > 0 && !existingReceipt) {
      pointsEarned = await recordContribution(ctx, owner, {
        type: "price_scan",
        referenceId: `receipt:${args.batchId}`,
        hasPhoto: !!args.receiptImageUrl,
      });
    }

    return {
      ok: true,
      receiptId,
      savedCount: savedItems.length,
      items: savedItems,
      pointsEarned,
      countMismatch: receiptRow.countMismatch ?? false,
    };
  },
});


/** Takes back what a receipt saved, and falls back on the newest price left. */
async function removeReceiptPrices(ctx: MutationCtx, receipt: Doc<"receipts">) {
  const saved = await ctx.db
    .query("priceObservations")
    .withIndex("by_saveId", (q) => q.eq("saveId", receipt.batchId))
    .collect();
  for (const observation of saved) await ctx.db.delete(observation._id);

  const seen = new Set<string>();
  for (const { storeId, productId, observedAt } of saved) {
    if (!productId || seen.has(`${storeId}${productId}`)) continue;
    seen.add(`${storeId}${productId}`);
    const shown = await ctx.db
      .query("storeProducts")
      .withIndex("by_store_product", (q) => q.eq("storeId", storeId).eq("productId", productId))
      .unique();
    if (!shown || shown.observedAt !== observedAt) continue; // Someone's newer price.
    const before = await ctx.db
      .query("priceObservations")
      .withIndex("by_store_product_time", (q) => q.eq("storeId", storeId).eq("productId", productId))
      .order("desc")
      .first();
    if (!before) {
      await ctx.db.delete(shown._id);
      continue;
    }
    await ctx.db.patch(shown._id, {
      priceCents: before.priceCents,
      priceBasis: before.priceBasis,
      unitPriceCents: before.unitPriceCents,
      unitBasis: before.unitBasis,
      sizeMin: before.sizeMin,
      sizeMax: before.sizeMax,
      sizeUnit: before.sizeUnit,
      promotionText: before.promotionText,
      promotionEffectiveCents: before.promotionEffectiveCents,
      promotion: before.promotion,
      matchConfidence: before.matchConfidence,
      observedAt: before.observedAt,
      updatedAt: Date.now(),
    });
  }
}

/**
 * Has this very receipt been saved already? Says when and how many prices, and
 * whether it was this shopper, but not who else.
 */
export const findSameReceipt = query({
  args: {
    ownerKey: v.optional(v.string()),
    chainKey: v.optional(v.string()),
    receiptDate: v.optional(v.number()),
    receiptTime: v.optional(v.string()),
    totalCents: v.optional(v.number()),
    transactionId: v.optional(v.string()),
    printedReceiptNumber: v.optional(v.string()),
    receiptBarcode: v.optional(v.string()),
  },
  handler: async (ctx, { ownerKey, ...receipt }) => {
    if (!receipt.receiptDate) return null;
    const DAY = 86_400_000;
    const sameDay = await ctx.db
      .query("receipts")
      .withIndex("by_receiptDate", (q) => q.gte("receiptDate", receipt.receiptDate! - DAY).lte("receiptDate", receipt.receiptDate! + DAY))
      .take(500);
    const owner = await resolveOwnerForRead(ctx, ownerKey);
    const same = sameDay.filter((r) => isSameReceipt(r, receipt));
    const own = same.find((r) => r.ownerKey === owner?.ownerKey);
    const found = own ?? same[0];
    return found
      ? { batchId: own?.batchId, own: !!own, savedAt: found.scannedAt, savedCount: found.itemCountSaved }
      : null;
  },
});
