import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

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
        createdAt: now,
        updatedAt: now,
      });
      return id;
    }

    await ctx.db.patch(existing._id, {
      name: name ?? existing.name,
      brand: brand ?? existing.brand,
      sizeText: sizeText ?? existing.sizeText,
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
      imageUrl: null, // Add imageUrl field to storeProducts schema if needed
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
