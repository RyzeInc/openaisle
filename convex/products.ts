import { mutation, query } from "./_generated/server";
import { describeDeal } from "../lib/deal";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { requireAdmin, resolveOwnerForWrite } from "./lib/auth";
import { attachPhoto, findInCatalog, searchTextFor } from "./lib/catalog";

// ============================================
// OFF DATA TYPES (for upsertFromOFF)
// ============================================

const nutritionValidator = v.optional(
  v.object({
    calories100g: v.optional(v.number()),
    caloriesServing: v.optional(v.number()),
    fat100g: v.optional(v.number()),
    fatServing: v.optional(v.number()),
    saturatedFat100g: v.optional(v.number()),
    saturatedFatServing: v.optional(v.number()),
    carbs100g: v.optional(v.number()),
    carbsServing: v.optional(v.number()),
    sugars100g: v.optional(v.number()),
    sugarsServing: v.optional(v.number()),
    fiber100g: v.optional(v.number()),
    fiberServing: v.optional(v.number()),
    protein100g: v.optional(v.number()),
    proteinServing: v.optional(v.number()),
    sodium100g: v.optional(v.number()),
    sodiumServing: v.optional(v.number()),
  })
);

// ============================================
// PRODUCT LOOKUP - Check DB first, skip OFF if found
// ============================================

/**
 * Look up a product by UPC - returns existing product if in our DB.
 * This is the primary lookup for the scan flow.
 */
export const lookupByUpc = query({
  args: { upc: v.string() },
  handler: async (ctx, { upc }) => {
    const product = await ctx.db
      .query("products")
      .withIndex("by_upc", (q) => q.eq("upc", upc))
      .unique();

    if (!product) {
      return { found: false, source: "none" as const };
    }

    // Only return approved products or products from trusted sources
    const isTrusted =
      product.source === "openfoodfacts" ||
      product.source === "upcitemdb" ||
      product.source === "seed" ||
      product.moderationStatus === "approved";

    if (product.source === "manual" && product.moderationStatus === "pending") {
      // Return with pending flag so UI can show "awaiting approval"
      return {
        found: true,
        source: "database" as const,
        product: {
          _id: product._id,
          upc: product.upc,
          name: product.name ?? `Product ${product.upc}`,
          brand: product.brand,
          sizeText: product.sizeText,
          imageUrl: product.imageUrl,
          imageUrlSmall: product.imageUrlSmall,
          categories: product.categories,
          isUSProduct: product.isUSProduct,
          moderationStatus: product.moderationStatus,
        },
        isPending: true,
      };
    }

    if (!isTrusted) {
      // Saved with a price, named by a shopper. Better than nothing if no
      // public database lists it.
      const { name, brand, sizeText, imageUrl } = product;
      return {
        found: false,
        source: "none" as const,
        unverified:
          name && product.moderationStatus !== "rejected" ? { _id: product._id, name, brand, sizeText, imageUrl } : undefined,
      };
    }

    return {
      found: true,
      source: "database" as const,
      product: {
        _id: product._id,
        upc: product.upc,
        name: product.name ?? `Product ${product.upc}`,
        brand: product.brand,
        sizeText: product.sizeText,
        servingSize: product.servingSize,
        imageUrl: product.imageUrl,
        imageUrlSmall: product.imageUrlSmall,
        categories: product.categories,
        nutrition: product.nutrition,
        nutriscoreGrade: product.nutriscoreGrade,
        novaGroup: product.novaGroup,
        ingredientsText: product.ingredientsText,
        allergens: product.allergens,
        traces: product.traces,
        isUSProduct: product.isUSProduct,
        moderationStatus: product.moderationStatus,
      },
    };
  },
});

/**
 * Save product data from Open Food Facts to our database.
 * Called after fetching from OFF API - caches the data locally.
 */
export const upsertFromOFF = mutation({
  args: {
    upc: v.string(),
    name: v.string(),
    brand: v.optional(v.string()),
    sizeText: v.optional(v.string()),
    servingSize: v.optional(v.string()),
    productType: v.union(
      v.literal("food"),
      v.literal("beauty"),
      v.literal("petfood"),
      v.literal("products"),
      v.literal("other")
    ),
    categories: v.optional(v.array(v.string())),
    imageUrl: v.optional(v.string()),
    imageUrlSmall: v.optional(v.string()),
    imageUrlOriginal: v.optional(v.string()),
    imageIngredientsUrl: v.optional(v.string()),
    imageNutritionUrl: v.optional(v.string()),
    nutrition: nutritionValidator,
    nutriscoreGrade: v.optional(v.string()),
    nutriscoreScore: v.optional(v.number()),
    novaGroup: v.optional(v.number()),
    ingredientsText: v.optional(v.string()),
    allergens: v.optional(v.array(v.string())),
    traces: v.optional(v.array(v.string())),
    offLastModifiedT: v.number(),
    offCreatedT: v.optional(v.number()),
    offCompleteness: v.optional(v.number()),
    isUSProduct: v.boolean(),
    source: v.optional(v.union(v.literal("openfoodfacts"), v.literal("upcitemdb"))),
  },
  handler: async (ctx, args) => {
    const now = Date.now();

    // Check if product already exists
    const existing = await ctx.db
      .query("products")
      .withIndex("by_upc", (q) => q.eq("upc", args.upc))
      .unique();

    if (existing) {
      // A shopper's own wording gives way to a public listing.
      if (!existing.source && !existing.moderationStatus) {
        await ctx.db.patch(existing._id, {
          name: args.name,
          brand: args.brand ?? existing.brand,
          sizeText: args.sizeText ?? existing.sizeText,
          productType: args.productType,
          imageUrl: args.imageUrl ?? existing.imageUrl,
          searchText: searchTextFor(args),
          source: args.source ?? "openfoodfacts",
          updatedAt: now,
        });
        return { productId: existing._id, action: "updated" as const };
      }
      // Product already in DB - don't overwrite (our data is source of truth)
      return { productId: existing._id, action: "exists" as const };
    }

    // Create new product from OFF data
    const productId = await ctx.db.insert("products", {
      upc: args.upc,
      name: args.name,
      brand: args.brand,
      sizeText: args.sizeText,
      servingSize: args.servingSize,
      productType: args.productType,
      categories: args.categories,
      imageUrl: args.imageUrl,
      imageUrlSmall: args.imageUrlSmall,
      imageUrlOriginal: args.imageUrlOriginal,
      imageIngredientsUrl: args.imageIngredientsUrl,
      imageNutritionUrl: args.imageNutritionUrl,
      nutrition: args.nutrition,
      nutriscoreGrade: args.nutriscoreGrade,
      nutriscoreScore: args.nutriscoreScore,
      novaGroup: args.novaGroup,
      ingredientsText: args.ingredientsText,
      allergens: args.allergens,
      traces: args.traces,
      offLastModifiedT: args.offLastModifiedT,
      offCreatedT: args.offCreatedT,
      offCompleteness: args.offCompleteness,
      isUSProduct: args.isUSProduct,
      searchText: searchTextFor(args),
      source: args.source ?? "openfoodfacts",
      createdAt: now,
      updatedAt: now,
    });

    return { productId, action: "created" as const };
  },
});

/**
 * Submit a manually-entered product (requires moderation).
 */
export const submitManualProduct = mutation({
  args: {
    upc: v.string(),
    name: v.string(),
    brand: v.optional(v.string()),
    sizeText: v.optional(v.string()),
    imageStorageId: v.optional(v.id("_storage")),
    // Honoured only for signed-out `anon_*` callers; signed-in submitters are
    // resolved server-side so attribution can't be forged.
    submittedBy: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const owner = await resolveOwnerForWrite(ctx, args.submittedBy);

    // Check if product already exists
    const existing = await ctx.db
      .query("products")
      .withIndex("by_upc", (q) => q.eq("upc", args.upc))
      .unique();

    if (existing?.name) {
      // Product already exists - don't allow duplicate submissions
      return {
        success: false,
        error: "Product already exists in database",
        productId: existing._id,
      };
    }

    // Get the image URL from storage if provided
    let imageUrl: string | undefined;
    if (args.imageStorageId) {
      imageUrl = await ctx.storage.getUrl(args.imageStorageId) ?? undefined;
    }

    // Create product with pending moderation status
    const submitted = {
      name: args.name,
      brand: args.brand,
      sizeText: args.sizeText,
      ...(imageUrl && {
        imageUrl,
        submittedImageStorageId: args.imageStorageId,
        photoAddedBy: owner.ownerKey,
        photoAddedAt: now,
      }),
      searchText: searchTextFor(args),
      source: "manual" as const,
      moderationStatus: "pending" as const,
      submittedBy: owner.ownerKey,
      isUSProduct: true, // Assume US since they're in a US store
      updatedAt: now,
    };
    // Saved before with a price but no name.
    if (existing) await ctx.db.patch(existing._id, submitted);
    const productId = existing?._id ?? (await ctx.db.insert("products", { upc: args.upc, ...submitted, createdAt: now }));

    return { success: true, productId };
  },
});

/**
 * Moderate a pending product (approve/reject).
 * Admin-only function.
 */
export const moderateProduct = mutation({
  args: {
    productId: v.id("products"),
    status: v.union(v.literal("approved"), v.literal("rejected")),
    note: v.optional(v.string()),
  },
  handler: async (ctx, { productId, status, note }) => {
    await requireAdmin(ctx);
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Must be authenticated to moderate products");
    }

    const now = Date.now();
    const product = await ctx.db.get(productId);

    if (!product) {
      throw new Error("Product not found");
    }

    if (product.source !== "manual") {
      throw new Error("Can only moderate manually-submitted products");
    }

    // Get the user record
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
      .first();

    await ctx.db.patch(productId, {
      moderationStatus: status,
      moderationNote: note,
      moderatedAt: now,
      moderatedBy: user?._id,
      updatedAt: now,
    });

    return { success: true };
  },
});

/**
 * List products pending moderation (for admin dashboard).
 */
export const listPendingProducts = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const pending = await ctx.db
      .query("products")
      .withIndex("by_moderation", (q) => q.eq("moderationStatus", "pending"))
      .order("desc")
      .take(50);

    return pending.map((p) => ({
      _id: p._id,
      upc: p.upc,
      name: p.name,
      brand: p.brand,
      sizeText: p.sizeText,
      imageUrl: p.imageUrl,
      submittedBy: p.submittedBy,
      createdAt: p.createdAt,
    }));
  },
});

/**
 * Generate upload URL for product images.
 */
export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

/**
 * A shopper's photo for a product that has none. The product is usually known;
 * one picked from a public search may not be saved yet.
 */
export const addPhoto = mutation({
  args: {
    upc: v.string(),
    storageId: v.id("_storage"),
    // Honoured only for signed-out `anon_*` callers.
    ownerKey: v.optional(v.string()),
    name: v.optional(v.string()),
    brand: v.optional(v.string()),
    sizeText: v.optional(v.string()),
  },
  handler: async (ctx, { upc, storageId, ownerKey, ...named }) => {
    const owner = await resolveOwnerForWrite(ctx, ownerKey);
    const now = Date.now();
    const existing = await ctx.db.query("products").withIndex("by_upc", (q) => q.eq("upc", upc)).unique();
    const productId =
      existing?._id ??
      (await ctx.db.insert("products", {
        upc,
        ...named,
        searchText: searchTextFor({ ...named, upc }),
        createdAt: now,
        updatedAt: now,
      }));
    const imageUrl = await attachPhoto(ctx, productId, storageId, owner.ownerKey);
    if (!imageUrl) throw new Error("That file isn't a photo we can use");
    return { imageUrl };
  },
});

/** Products in OpenAisle by name, for matching receipts and picking a product. */
export const findByName = query({
  args: { query: v.string(), limit: v.optional(v.number()) },
  handler: async (ctx, { query, limit }) => {
    const found = await findInCatalog(ctx, query, Math.max(1, Math.min(limit ?? 8, 20)));
    return found.map((p) => ({
      upc: p.upc,
      name: p.name!,
      brand: p.brand,
      sizeText: p.sizeText,
      imageUrl: p.imageUrl ?? p.imageUrlSmall,
      /** Named by a shopper, with no public listing behind it. */
      byShopper: (!p.source || p.source === "manual") && p.moderationStatus !== "approved",
    }));
  },
});

// ============================================
// EXISTING FUNCTIONS (preserved)
// ============================================

export const getByUpc = query({
  args: { upc: v.string() },
  handler: async (ctx, { upc }) => {
    return await ctx.db.query("products").withIndex("by_upc", (q) => q.eq("upc", upc)).unique();
  },
});

export const upsertByUpc = mutation({
  args: {
    upc: v.string(),
    name: v.optional(v.string()),
    brand: v.optional(v.string()),
    sizeText: v.optional(v.string()),
  },
  handler: async (ctx, { upc, name, brand, sizeText }) => {
    const now = Date.now();
    const existing = await ctx.db.query("products").withIndex("by_upc", (q) => q.eq("upc", upc)).unique();

    if (!existing) {
      const id = await ctx.db.insert("products", {
        upc,
        name,
        brand,
        sizeText,
        searchText: searchTextFor({ name, brand, upc }),
        createdAt: now,
        updatedAt: now,
      });
      return id;
    }

    await ctx.db.patch(existing._id, {
      name: name ?? existing.name,
      brand: brand ?? existing.brand,
      sizeText: sizeText ?? existing.sizeText,
      searchText: searchTextFor({ name: name ?? existing.name, brand: brand ?? existing.brand, upc }),
      updatedAt: now,
    });

    const nextName = name ?? existing.name ?? `UPC ${upc}`;
    const nextBrand = brand ?? existing.brand;
    const nextSizeText = sizeText ?? existing.sizeText;
    const searchText = [nextName, nextBrand, upc].filter(Boolean).join(" ");

    const snapshots = await ctx.db
      .query("storeProducts")
      .withIndex("by_product", (q) => q.eq("productId", existing._id))
      .collect();

    await Promise.all(
      snapshots.map((snap) =>
        ctx.db.patch(snap._id, {
          name: nextName,
          brand: nextBrand,
          sizeText: nextSizeText,
          searchText,
        }),
      ),
    );

    return existing._id;
  },
});

export const searchStoreProducts = query({
  args: {
    query: v.optional(v.string()),
    storeId: v.optional(v.id("stores")),
    brand: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, { query, storeId, brand, limit }) => {
    const text = (query ?? "").trim();
    const take = Math.max(1, Math.min(limit ?? 25, 50));

    if (!text) {
      let base = storeId
        ? ctx.db.query("storeProducts").withIndex("by_store_updated", (q) => q.eq("storeId", storeId))
        : ctx.db.query("storeProducts");

      if (brand) {
        base = base.filter((q) => q.eq(q.field("brand"), brand));
      }

      return await base.order("desc").take(take);
    }

    return await ctx.db
      .query("storeProducts")
      .withSearchIndex("search_store_products", (q) => {
        let builder = q.search("searchText", text);
        if (storeId) builder = builder.eq("storeId", storeId);
        if (brand) builder = builder.eq("brand", brand);
        return builder;
      })
      .take(take);
  },
});

/**
 * Store-agnostic product search - searches the products catalog
 * without any store context. Returns universal products that can
 * be compared across stores in the basket.
 */
export const searchProductsCatalog = query({
  args: {
    query: v.optional(v.string()),
    brand: v.optional(v.string()),
    productType: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, { query, brand, productType, limit }) => {
    const text = (query ?? "").trim();
    const take = Math.max(1, Math.min(limit ?? 30, 100));

    // Helper to enrich products with price data
    async function enrichWithPrices(products: Array<{
      _id: Id<"products">;
      upc: string;
      name?: string;
      brand?: string;
      sizeText?: string;
      imageUrl?: string;
      imageUrlSmall?: string;
      productType?: string;
      categories?: string[];
    }>) {
      return Promise.all(
        products.map(async (p) => {
          // Get all price observations for this product
          const observations = await ctx.db
            .query("priceObservations")
            .filter((q) => q.eq(q.field("productId"), p._id))
            .collect();

          // Get unique stores and compute price range
          const storeIds = new Set<string>();
          let minPriceCents: number | undefined;
          let maxPriceCents: number | undefined;
          const latest = new Map<string, (typeof observations)[number]>();

          for (const obs of observations) {
            storeIds.add(obs.storeId);
            if (obs.observedAt >= (latest.get(obs.storeId)?.observedAt ?? 0)) latest.set(obs.storeId, obs);
            if (minPriceCents === undefined || obs.priceCents < minPriceCents) {
              minPriceCents = obs.priceCents;
            }
            if (maxPriceCents === undefined || obs.priceCents > maxPriceCents) {
              maxPriceCents = obs.priceCents;
            }
          }

          // The lowest sale price still running, from each store's newest price.
          const [bestDeal] = [...latest.values()]
            .filter((obs) => describeDeal(obs)?.cents !== undefined)
            .sort((a, b) => a.promotionEffectiveCents! - b.promotionEffectiveCents!);

          return {
            _id: p._id,
            upc: p.upc,
            name: p.name ?? `Product ${p.upc}`,
            brand: p.brand,
            sizeText: p.sizeText,
            deal: bestDeal && {
              priceCents: bestDeal.priceCents,
              priceBasis: bestDeal.priceBasis,
              promotionText: bestDeal.promotionText,
              promotionEffectiveCents: bestDeal.promotionEffectiveCents,
              promotion: bestDeal.promotion,
              observedAt: bestDeal.observedAt,
            },
            imageUrl: p.imageUrl ?? p.imageUrlSmall,
            productType: p.productType,
            categories: p.categories,
            // Price range info
            storeCount: storeIds.size,
            minPriceCents,
            maxPriceCents,
            hasPriceData: storeIds.size > 0,
          };
        })
      );
    }

    // If no query, return recently updated products
    if (!text) {
      const products = await ctx.db
        .query("products")
        .order("desc")
        .take(take);

      // Filter by brand/type if specified
      const filtered = products
        .filter(p => p.name && (!brand || p.brand === brand))
        .filter(p => !productType || p.productType === productType);

      return enrichWithPrices(filtered);
    }

    return enrichWithPrices(await findInCatalog(ctx, text, take, { brand, productType }));
  },
});

/**
 * Get price range for a product across all stores
 * Used to show "Prices from $X.XX - $Y.YY" in search results
 */
export const getProductPriceRange = query({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    const storeProducts = await ctx.db
      .query("storeProducts")
      .withIndex("by_product", (q) => q.eq("productId", productId))
      .collect();

    if (storeProducts.length === 0) {
      return { hasPrices: false, storeCount: 0 };
    }

    const prices = storeProducts.map(sp => sp.priceCents);
    const minPrice = Math.min(...prices);
    const maxPrice = Math.max(...prices);

    return {
      hasPrices: true,
      storeCount: storeProducts.length,
      minPriceCents: minPrice,
      maxPriceCents: maxPrice,
      samePrice: minPrice === maxPrice,
    };
  },
});

export const getProductById = query({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    const product = await ctx.db.get(productId);
    if (!product) return null;
    
    // Get the first store product to get image/description if available
    const storeProduct = await ctx.db
      .query("storeProducts")
      .withIndex("by_product", (q) => q.eq("productId", productId))
      .first();
    
    return {
      _id: product._id,
      upc: product.upc,
      name: product.name ?? storeProduct?.name ?? `Product ${product.upc}`,
      brand: product.brand ?? storeProduct?.brand,
      size: product.sizeText ?? storeProduct?.sizeText,
      description: null, // Add description field to schema if needed
      imageUrl: product.imageUrl ?? product.imageUrlSmall ?? null,
    };
  },
});

export const getPriceObservationsForProduct = query({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    // Get all store products for this product (they have latest prices)
    const storeProducts = await ctx.db
      .query("storeProducts")
      .withIndex("by_product", (q) => q.eq("productId", productId))
      .collect();
    
    // Build observations with enhanced price fields
    return storeProducts.map((sp) => ({
      storeId: sp.storeId,
      priceCents: sp.priceCents,
      priceBasis: sp.priceBasis ?? "each",
      unitPriceCents: sp.unitPriceCents,
      unitBasis: sp.unitBasis,
      sizeMin: sp.sizeMin,
      sizeMax: sp.sizeMax,
      sizeUnit: sp.sizeUnit,
      promotionText: sp.promotionText,
      promotionEffectiveCents: sp.promotionEffectiveCents,
      promotion: sp.promotion,
      isStoreBrand: sp.isStoreBrand,
      matchConfidence: sp.matchConfidence,
      observedAt: sp.observedAt,
    }));
  },
});

/**
 * Get detailed product info including all store prices
 */
export const getProductWithPrices = query({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    const product = await ctx.db.get(productId);
    if (!product) return null;
    
    // Get all store products for this product
    const storeProducts = await ctx.db
      .query("storeProducts")
      .withIndex("by_product", (q) => q.eq("productId", productId))
      .collect();
    
    // Get store details for each
    const storeIds = [...new Set(storeProducts.map(sp => sp.storeId))];
    const stores = await Promise.all(storeIds.map(id => ctx.db.get(id)));
    const storeMap = new Map(stores.filter(Boolean).map(s => [s!._id, s!]));
    
    // Find the best (lowest) price
    const sortedByPrice = [...storeProducts].sort((a, b) => a.priceCents - b.priceCents);
    const bestPrice = sortedByPrice[0];
    
    return {
      _id: product._id,
      upc: product.upc,
      name: product.name ?? storeProducts[0]?.name ?? `Product ${product.upc}`,
      brand: product.brand ?? storeProducts[0]?.brand,
      sizeText: product.sizeText ?? storeProducts[0]?.sizeText,
      
      // Best price info
      bestPriceCents: bestPrice?.priceCents,
      bestPriceStoreId: bestPrice?.storeId,
      bestPriceStoreName: bestPrice ? storeMap.get(bestPrice.storeId)?.name : undefined,
      
      // All store prices
      storePrices: storeProducts.map(sp => {
        const store = storeMap.get(sp.storeId);
        return {
          storeId: sp.storeId,
          storeName: store?.name,
          priceCents: sp.priceCents,
          priceBasis: sp.priceBasis ?? "each",
          unitPriceCents: sp.unitPriceCents,
          unitBasis: sp.unitBasis,
          promotionText: sp.promotionText,
          promotionEffectiveCents: sp.promotionEffectiveCents,
          promotion: sp.promotion,
          isStoreBrand: sp.isStoreBrand,
          matchConfidence: sp.matchConfidence,
          observedAt: sp.observedAt,
        };
      }),
    };
  },
});

/**
 * Seeds sample grocery products into the database for demo/dev purposes.
 * Creates products in the `products` table and populates `storeProducts` 
 * with prices at each seeded store.
 */
export const seedProducts = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const now = Date.now();

    // Sample grocery products with realistic UPCs and data
    const sampleProducts = [
      // Dairy
      { upc: "078742000107", name: "Whole Milk", brand: "Great Value", sizeText: "1 gallon", basePriceCents: 348 },
      { upc: "041130006159", name: "2% Reduced Fat Milk", brand: "Publix", sizeText: "1 gallon", basePriceCents: 379 },
      { upc: "036632000019", name: "Large Eggs", brand: "Eggland's Best", sizeText: "12 ct", basePriceCents: 449 },
      { upc: "049000050103", name: "Greek Yogurt", brand: "Chobani", sizeText: "5.3 oz", basePriceCents: 169 },
      { upc: "021130099221", name: "Butter Salted", brand: "Kerrygold", sizeText: "8 oz", basePriceCents: 549 },
      { upc: "070470000671", name: "Shredded Cheddar Cheese", brand: "Kraft", sizeText: "8 oz", basePriceCents: 399 },
      
      // Bread & Bakery
      { upc: "073410013270", name: "White Bread", brand: "Nature's Own", sizeText: "20 oz", basePriceCents: 349 },
      { upc: "072945620102", name: "Whole Wheat Bread", brand: "Dave's Killer Bread", sizeText: "21 oz", basePriceCents: 579 },
      { upc: "014100044468", name: "English Muffins", brand: "Thomas'", sizeText: "6 ct", basePriceCents: 449 },
      
      // Produce (unit prices)
      { upc: "000000004011", name: "Bananas", brand: null, sizeText: "per lb", basePriceCents: 59 },
      { upc: "000000004065", name: "Green Grapes", brand: null, sizeText: "per lb", basePriceCents: 299 },
      { upc: "000000003082", name: "Gala Apples", brand: null, sizeText: "per lb", basePriceCents: 179 },
      { upc: "000000004664", name: "Roma Tomatoes", brand: null, sizeText: "per lb", basePriceCents: 199 },
      { upc: "000000004060", name: "Broccoli Crowns", brand: null, sizeText: "per lb", basePriceCents: 249 },
      { upc: "000000004068", name: "Yellow Onions", brand: null, sizeText: "per lb", basePriceCents: 129 },
      
      // Meat & Protein
      { upc: "041130002632", name: "Chicken Breast Boneless", brand: "Publix", sizeText: "per lb", basePriceCents: 499 },
      { upc: "074175451042", name: "Ground Beef 80/20", brand: "Certified Angus Beef", sizeText: "per lb", basePriceCents: 599 },
      { upc: "023700012333", name: "Bacon", brand: "Oscar Mayer", sizeText: "16 oz", basePriceCents: 699 },
      
      // Pantry Staples
      { upc: "051500246023", name: "Peanut Butter Creamy", brand: "Jif", sizeText: "16 oz", basePriceCents: 389 },
      { upc: "051500255162", name: "Grape Jelly", brand: "Smucker's", sizeText: "18 oz", basePriceCents: 329 },
      { upc: "021000658831", name: "Mayonnaise", brand: "Hellmann's", sizeText: "30 oz", basePriceCents: 649 },
      { upc: "054400000078", name: "Ketchup", brand: "Heinz", sizeText: "38 oz", basePriceCents: 449 },
      { upc: "041129474892", name: "Chicken Broth", brand: "Swanson", sizeText: "32 oz", basePriceCents: 299 },
      { upc: "020000124285", name: "Pasta Spaghetti", brand: "Barilla", sizeText: "16 oz", basePriceCents: 169 },
      { upc: "051000012517", name: "Pasta Sauce Marinara", brand: "Prego", sizeText: "24 oz", basePriceCents: 349 },
      
      // Beverages
      { upc: "049000006346", name: "Coca-Cola", brand: "Coca-Cola", sizeText: "12 pack 12 oz cans", basePriceCents: 699 },
      { upc: "012000161155", name: "Orange Juice", brand: "Tropicana", sizeText: "52 oz", basePriceCents: 449 },
      { upc: "041303020807", name: "Sparkling Water", brand: "LaCroix", sizeText: "8 pack 12 oz cans", basePriceCents: 499 },
      
      // Snacks
      { upc: "028400071420", name: "Potato Chips", brand: "Lay's", sizeText: "10 oz", basePriceCents: 449 },
      { upc: "044000032182", name: "Oreo Cookies", brand: "Nabisco", sizeText: "14.3 oz", basePriceCents: 499 },
    ];

    // Get all seeded stores and chains upfront (minimize queries)
    const stores = await ctx.db.query("stores").collect();
    if (stores.length === 0) {
      throw new Error("No stores found. Run ensureSeeded first.");
    }
    
    const chains = await ctx.db.query("storeChains").collect();
    const chainById = new Map(chains.map((c) => [c._id, c]));

    // Get all existing products upfront
    const existingProducts = await ctx.db.query("products").collect();
    const productByUpc = new Map(existingProducts.map((p) => [p.upc, p]));

    // Get all existing storeProducts upfront
    const existingStoreProducts = await ctx.db.query("storeProducts").collect();
    const storeProductKey = (storeId: string, productId: string) => `${storeId}:${productId}`;
    const existingStoreProductSet = new Set(
      existingStoreProducts.map((sp) => storeProductKey(sp.storeId, sp.productId))
    );

    // Price variation by chain (simulate different store pricing)
    const chainPriceMultipliers: Record<string, number> = {
      "publix": 1.0,
      "whole-foods": 1.15,
      "walmart": 0.92,
      "target": 0.98,
      "kroger": 0.95,
    };

    let productsCreated = 0;
    let storeProductsCreated = 0;

    for (const item of sampleProducts) {
      // Check if product already exists (from our in-memory map)
      const product = productByUpc.get(item.upc);
      let productId = product?._id;
      
      if (!product) {
        productId = await ctx.db.insert("products", {
          upc: item.upc,
          name: item.name,
          brand: item.brand ?? undefined,
          sizeText: item.sizeText,
          createdAt: now,
          updatedAt: now,
        });
        productsCreated++;
      }

      if (!productId) continue;

      // Determine if this is a variable-weight item (per lb)
      const isPerLb = item.sizeText?.includes("per lb");
      const priceBasis = isPerLb ? "lb" : "each";

      // Create storeProducts entries for each store
      for (const store of stores) {
        const key = storeProductKey(store._id, productId);
        if (existingStoreProductSet.has(key)) continue;

        // Get chain slug to apply price multiplier (from our in-memory map)
        const chain = chainById.get(store.chainId);
        const chainSlug = chain?.slug ?? "publix";
        const multiplier = chainPriceMultipliers[chainSlug] ?? 1.0;
        
        // Add some random variance (+/- 5%)
        const variance = 0.95 + Math.random() * 0.1;
        const priceCents = Math.round(item.basePriceCents * multiplier * variance);

        // Calculate unit price for packaged items with size
        let unitPriceCents: number | undefined;
        let unitBasis: string | undefined;
        if (!isPerLb && item.sizeText) {
          // Extract size from sizeText (e.g., "16 oz" -> 16)
          const sizeMatch = item.sizeText.match(/(\d+(?:\.\d+)?)\s*(oz|fl\s*oz)/i);
          if (sizeMatch) {
            const sizeValue = parseFloat(sizeMatch[1]);
            unitPriceCents = Math.round(priceCents / sizeValue);
            unitBasis = "oz";
          }
        }

        // Determine if store brand (random for demo, or if chain slug matches brand pattern)
        const isStoreBrand = chain && item.brand?.toLowerCase().includes(chainSlug.split("-")[0]);

        const searchText = [item.name, item.brand, item.upc].filter(Boolean).join(" ");

        await ctx.db.insert("storeProducts", {
          storeId: store._id,
          productId: productId,
          upc: item.upc,
          name: item.name,
          brand: item.brand ?? undefined,
          sizeText: item.sizeText,
          searchText,
          isStoreBrand: isStoreBrand || undefined,
          priceCents,
          priceBasis,
          unitPriceCents,
          unitBasis,
          matchConfidence: "high",
          observedAt: now - Math.floor(Math.random() * 7 * 24 * 60 * 60 * 1000),
          updatedAt: now,
        });
        existingStoreProductSet.add(key);
        storeProductsCreated++;
      }
    }

    return { 
      ok: true, 
      productsCreated, 
      storeProductsCreated,
      message: `Created ${productsCreated} products and ${storeProductsCreated} store products`
    };
  },
});

/**
 * Clears all seed data from the database.
 * Removes products with source="seed" and their associated storeProducts.
 */
export const clearSeedData = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    let productsDeleted = 0;
    let storeProductsDeleted = 0;

    // Find all seed products
    const seedProducts = await ctx.db
      .query("products")
      .filter((q) => q.eq(q.field("source"), "seed"))
      .collect();

    // Delete associated storeProducts first
    for (const product of seedProducts) {
      const storeProducts = await ctx.db
        .query("storeProducts")
        .withIndex("by_product", (q) => q.eq("productId", product._id))
        .collect();
      
      for (const sp of storeProducts) {
        await ctx.db.delete(sp._id);
        storeProductsDeleted++;
      }
    }

    // Delete the seed products
    for (const product of seedProducts) {
      await ctx.db.delete(product._id);
      productsDeleted++;
    }

    return {
      ok: true,
      productsDeleted,
      storeProductsDeleted,
      message: `Deleted ${productsDeleted} seed products and ${storeProductsDeleted} store products`,
    };
  },
});

/**
 * Clears ALL product data from the database for a fresh start.
 * Use with caution - this deletes everything!
 */
export const clearAllProducts = mutation({
  args: { confirmDelete: v.literal("DELETE_ALL_PRODUCTS") },
  handler: async (ctx, { confirmDelete }) => {
    await requireAdmin(ctx);
    if (confirmDelete !== "DELETE_ALL_PRODUCTS") {
      throw new Error("Must confirm deletion with 'DELETE_ALL_PRODUCTS'");
    }

    let productsDeleted = 0;
    let storeProductsDeleted = 0;

    // Delete all storeProducts first
    const allStoreProducts = await ctx.db.query("storeProducts").collect();
    for (const sp of allStoreProducts) {
      await ctx.db.delete(sp._id);
      storeProductsDeleted++;
    }

    // Delete all products
    const allProducts = await ctx.db.query("products").collect();
    for (const product of allProducts) {
      await ctx.db.delete(product._id);
      productsDeleted++;
    }

    return {
      ok: true,
      productsDeleted,
      storeProductsDeleted,
      message: `Deleted ALL ${productsDeleted} products and ${storeProductsDeleted} store products`,
    };
  },
});

// ============================================
// CATEGORY MIGRATION
// ============================================

/**
 * Migration: Fix category format for existing products.
 * 
 * Products imported before the fix had categories stored without the "en:" prefix
 * (e.g., "beverages" instead of "en:beverages").
 * 
 * This mutation:
 * 1. Finds all products with categories missing the "en:" prefix
 * 2. Adds the prefix to match our productCategories.offTag format
 * 
 * Run this once to fix historical data.
 */
export const migrateCategoryFormat = mutation({
  args: {
    dryRun: v.optional(v.boolean()), // If true, just report what would change
    batchSize: v.optional(v.number()), // Limit how many to process (default: all)
  },
  handler: async (ctx, { dryRun = false, batchSize }) => {
    await requireAdmin(ctx);
    const allProducts = await ctx.db.query("products").collect();
    
    let scanned = 0;
    let updated = 0;
    let skipped = 0;
    const examples: Array<{ upc: string; before: string[]; after: string[] }> = [];

    for (const product of allProducts) {
      if (batchSize && scanned >= batchSize) break;
      scanned++;

      // Skip products without categories
      if (!product.categories || product.categories.length === 0) {
        skipped++;
        continue;
      }

      // Check if any categories need the en: prefix
      const needsUpdate = product.categories.some(cat => !cat.startsWith("en:"));
      
      if (!needsUpdate) {
        skipped++;
        continue;
      }

      // Fix the categories - add en: prefix where missing
      const fixedCategories = product.categories.map(cat => 
        cat.startsWith("en:") ? cat : `en:${cat}`
      );

      // Store example for reporting
      if (examples.length < 5) {
        examples.push({
          upc: product.upc,
          before: product.categories,
          after: fixedCategories,
        });
      }

      if (!dryRun) {
        await ctx.db.patch(product._id, {
          categories: fixedCategories,
          updatedAt: Date.now(),
        });
      }
      
      updated++;
    }

    return {
      dryRun,
      scanned,
      updated,
      skipped,
      examples,
      message: dryRun 
        ? `Would update ${updated} products (${skipped} already correct or no categories)`
        : `Updated ${updated} products (${skipped} already correct or no categories)`,
    };
  },
});

/**
 * Re-fetch categories from OFF for products that have none.
 * Useful for products that were imported before category extraction was added.
 * 
 * This is an expensive operation - use batchSize to limit.
 */
export const backfillCategoriesFromOFF = mutation({
  args: {
    batchSize: v.optional(v.number()), // Default: 10
  },
  handler: async (ctx, { batchSize = 10 }) => {
    await requireAdmin(ctx);
    // Find products from OFF that have no categories
    const products = await ctx.db
      .query("products")
      .filter(q => q.eq(q.field("source"), "openfoodfacts"))
      .collect();

    const productsWithoutCategories = products.filter(
      p => !p.categories || p.categories.length === 0
    );

    const toProcess = productsWithoutCategories.slice(0, batchSize);
    
    return {
      totalWithoutCategories: productsWithoutCategories.length,
      willProcess: toProcess.length,
      upcs: toProcess.map(p => p.upc),
      message: `Found ${productsWithoutCategories.length} OFF products without categories. ` +
        `Use the offApi.lookupBarcode action to re-fetch each, then upsertFromOFF to update. ` +
        `This requires a client-side script due to the action requirement.`,
    };
  },
});
