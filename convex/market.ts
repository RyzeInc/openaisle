/**
 * Market Intelligence Queries — The Grocery Exchange
 *
 * Powers the /market dashboard. Every query is designed to return
 * rich, display-ready data even when tables are sparse (early-stage).
 */

import { query } from "./_generated/server";
import { v } from "convex/values";

// ────────────────────────────────────────────────────────────────────────────
// HEADLINE STATS  (the big bold hero numbers at top of page)
// ────────────────────────────────────────────────────────────────────────────

export const getHeadlineStats = query({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const h24 = now - 86_400_000;
    const h48 = now - 172_800_000;
    const d7 = now - 604_800_000;

    const products = await ctx.db.query("products").collect();
    const stores = await ctx.db.query("stores").collect();
    const storeProducts = await ctx.db.query("storeProducts").collect();
    const allObs = await ctx.db.query("priceObservations").collect();
    const changes = await ctx.db.query("priceChangeEvents").collect();

    const locations = stores.filter((s) => s.kind === "location").length;
    const chains = new Set(stores.map((s) => s.chainId)).size;
    const obs24h = allObs.filter((o) => o.observedAt > h24).length;
    const obs48to24 = allObs.filter((o) => o.observedAt > h48 && o.observedAt <= h24).length;
    const obsDelta = obs48to24 > 0 ? ((obs24h - obs48to24) / obs48to24) * 100 : obs24h > 0 ? 100 : 0;
    const changes24h = changes.filter((c) => c.detectedAt > h24).length;
    const changes7d = changes.filter((c) => c.detectedAt > d7).length;
    const contributors7d = new Set(allObs.filter((o) => o.observedAt > d7).map((o) => o.ownerKey)).size;

    // Average price across all tracked storeProducts
    const prices = storeProducts.map((sp) => sp.priceCents).filter(Boolean);
    const avgPriceCents = prices.length > 0 ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : 0;

    // Price range
    const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
    const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;

    return {
      avgPriceCents,
      minPriceCents: minPrice,
      maxPriceCents: maxPrice,
      totalProducts: products.length,
      totalLocations: locations,
      totalChains: chains,
      totalObservations: allObs.length,
      totalStoreProducts: storeProducts.length,
      obs24h,
      obsDelta: Math.round(obsDelta * 10) / 10,
      changes24h,
      changes7d,
      contributors7d,
      updatedAt: now,
    };
  },
});

// ────────────────────────────────────────────────────────────────────────────
// TICKER RIBBON  (scrolling top bar: pseudo-indices or real ones)
// ────────────────────────────────────────────────────────────────────────────

export const getTickerRibbon = query({
  args: {},
  handler: async (ctx) => {
    // Try real indices
    const indices = await ctx.db.query("priceIndices").collect();
    if (indices.length > 0) {
      return indices.slice(0, 10).map((idx) => ({
        id: idx._id,
        symbol: idx.slug.toUpperCase().replace(/-/g, "."),
        name: idx.name,
        valueCents: Math.round(idx.currentValue * 100),
        change: idx.changePercent ?? 0,
        direction: (idx.changeDirection ?? "flat") as "up" | "down" | "flat",
      }));
    }

    // Fallback: build pseudo-ticker from storeProducts grouped by brand
    const storeProducts = await ctx.db.query("storeProducts").collect();
    if (storeProducts.length === 0) {
      // Absolute fallback — aspirational tickers
      return [
        { id: "dairy", symbol: "DAIRY", name: "Dairy Index", valueCents: 0, change: 0, direction: "flat" as const },
        { id: "bread", symbol: "BREAD", name: "Bread Index", valueCents: 0, change: 0, direction: "flat" as const },
        { id: "meat", symbol: "MEAT", name: "Meat Index", valueCents: 0, change: 0, direction: "flat" as const },
        { id: "produce", symbol: "PRODUCE", name: "Produce Index", valueCents: 0, change: 0, direction: "flat" as const },
        { id: "frozen", symbol: "FROZEN", name: "Frozen Index", valueCents: 0, change: 0, direction: "flat" as const },
        { id: "snacks", symbol: "SNACKS", name: "Snacks Index", valueCents: 0, change: 0, direction: "flat" as const },
        { id: "bev", symbol: "BEV", name: "Beverage Index", valueCents: 0, change: 0, direction: "flat" as const },
        { id: "pantry", symbol: "PANTRY", name: "Pantry Index", valueCents: 0, change: 0, direction: "flat" as const },
      ];
    }

    const brandGroups = new Map<string, number[]>();
    for (const sp of storeProducts) {
      const brand = sp.brand || "Other";
      if (!brandGroups.has(brand)) brandGroups.set(brand, []);
      brandGroups.get(brand)!.push(sp.priceCents);
    }

    return [...brandGroups.entries()]
      .filter(([, p]) => p.length >= 1)
      .slice(0, 10)
      .map(([brand, prices]) => ({
        id: brand,
        symbol: brand.substring(0, 6).toUpperCase(),
        name: brand,
        valueCents: Math.round(prices.reduce((a, b) => a + b, 0) / prices.length),
        change: 0,
        direction: "flat" as const,
      }));
  },
});

// ────────────────────────────────────────────────────────────────────────────
// CATEGORY SECTORS  (Dairy, Produce, Bakery, etc. — like equity sectors)
// ────────────────────────────────────────────────────────────────────────────

// Map sector slugs to OFF category tags that belong to them
// Based on Open Food Facts taxonomy
const SECTOR_OFF_TAGS: Record<string, string[]> = {
  // Core grocery (fixed position)
  "produce": [
    "en:fruits", "en:vegetables", "en:fresh-foods", "en:fruits-and-vegetables-based-foods",
    "en:legumes-and-their-products", "en:legumes", "en:soups", "en:fresh-soups", "en:dehydrated-soups"
  ],
  "dairy-eggs": [
    "en:dairies", "en:eggs", "en:butters", "en:cheeses", "en:yogurts", "en:milks",
    "en:milk-and-dairy-products", "en:dairy-desserts", "en:ice-cream", "en:milk-and-yogurt"
  ],
  "bread-bakery": [
    "en:breads", "en:pastries", "en:cakes", "en:biscuits-and-cakes", 
    "en:whole-grain-bread", "en:white-bread"
  ],
  "meat-seafood": [
    "en:meats", "en:seafood", "en:fishes", "en:poultry", "en:fish-meat-eggs",
    "en:processed-meat", "en:offals", "en:lean-fish", "en:fatty-fish", "en:smoked-fish"
  ],
  "pantry": [
    "en:cereals", "en:pasta", "en:rice", "en:canned-foods", "en:sauces", "en:condiments",
    "en:oils", "en:spices", "en:spreads", "en:sweet-spreads", "en:breakfasts",
    "en:cereals-and-potatoes", "en:potatoes", "en:breakfast-cereals", "en:dressings-and-sauces",
    "en:fats-and-sauces", "en:fats", "en:vegetable-oils", "en:composite-foods",
    "en:pizza-pies-and-quiches", "en:one-dish-meals", "en:sandwiches"
  ],
  
  // Dynamic sectors (ordered by activity)
  "beverages": [
    "en:beverages", "en:waters", "en:sodas", "en:fruit-juices", "en:coffees", "en:teas",
    "en:iced-teas", "en:energy-drinks", "en:sports-drinks", "en:sweetened-beverages",
    "en:artificially-sweetened-beverages", "en:unsweetened-beverages", "en:fruit-nectars",
    "en:waters-and-flavored-waters", "en:teas-and-herbal-teas-and-coffees", "en:plant-based-milk-substitutes"
  ],
  "snacks": [
    "en:snacks", "en:chips", "en:crackers", "en:popcorn", "en:nuts", "en:sweet-snacks",
    "en:biscuits", "en:desserts", "en:salty-snacks", "en:appetizers", "en:sugary-snacks",
    "en:chocolate-products", "en:sweets", "en:nut-butter", "en:unsalted-nuts", "en:salted-nuts"
  ],
  "frozen": [
    "en:frozen-foods", "en:ice-creams", "en:frozen-desserts", "en:frozen-pizzas"
  ],
  "deli": [
    "en:deli", "en:prepared-foods", "en:ready-to-eat", "en:salads", "en:charcuterie"
  ],
  "baby-infant": [
    "en:baby-foods", "en:infant-formulas", "en:baby-milks", "en:baby-foods-and-milks"
  ],
  "personal-care": [
    "en:cosmetics", "en:body-care", "en:hair-care", "en:skin-care", "en:hygiene",
    "en:toothpastes", "en:soaps", "en:shampoos", "en:deodorants", "en:showers-and-baths"
  ],
  "household": [
    "en:cleaning-products", "en:household-products", "en:household-chemicals",
    "en:laundry-detergents", "en:detergents", "en:bleach"
  ],
  "pet-supplies": [
    "en:pet-food", "en:cat-food", "en:dog-food", "en:bird-food", "en:fish-food",
    "en:dry-pet-food", "en:wet-pet-food"
  ],
  "health-wellness": [
    "en:vitamins", "en:supplements", "en:medical-products", "en:medicine"
  ],
  "electronics": [
    "en:electronics", "en:batteries", "en:electronic-products"
  ],
};

// Sectors in fixed display order (core grocery first, then dynamic)
const FIXED_SECTORS = [
  { name: "Produce", emoji: "🥬", slug: "produce", fixed: true },
  { name: "Dairy & Eggs", emoji: "🥛", slug: "dairy-eggs", fixed: true },
  { name: "Bread & Bakery", emoji: "🍞", slug: "bread-bakery", fixed: true },
  { name: "Meat & Seafood", emoji: "🥩", slug: "meat-seafood", fixed: true },
  { name: "Pantry Staples", emoji: "🥫", slug: "pantry", fixed: true },
];

const DYNAMIC_SECTORS = [
  { name: "Beverages", emoji: "🥤", slug: "beverages", fixed: false },
  { name: "Snacks", emoji: "🍿", slug: "snacks", fixed: false },
  { name: "Frozen Foods", emoji: "🧊", slug: "frozen", fixed: false },
  { name: "Deli & Prepared", emoji: "🥗", slug: "deli", fixed: false },
  { name: "Baby & Infant", emoji: "🍼", slug: "baby-infant", fixed: false },
  { name: "Personal Care", emoji: "🧴", slug: "personal-care", fixed: false },
  { name: "Household", emoji: "🧹", slug: "household", fixed: false },
  { name: "Pet Supplies", emoji: "🐾", slug: "pet-supplies", fixed: false },
  { name: "Health & Wellness", emoji: "💊", slug: "health-wellness", fixed: false },
  { name: "Electronics", emoji: "🔋", slug: "electronics", fixed: false },
];

export const getCategorySectors = query({
  args: {},
  handler: async (ctx) => {
    const indices = await ctx.db.query("priceIndices").collect();
    const catIndices = indices.filter((i) => i.indexType === "category");

    if (catIndices.length > 0) {
      return catIndices.slice(0, 15).map((idx) => ({
        id: idx._id,
        name: idx.name,
        slug: idx.slug,
        value: idx.currentValue,
        change: idx.changePercent ?? 0,
        direction: (idx.changeDirection ?? "flat") as "up" | "down" | "flat",
        products: idx.productCount ?? 0,
        observations: idx.observationCount,
      }));
    }

    const allSectors = [...FIXED_SECTORS, ...DYNAMIC_SECTORS];

    // Get all products with categories
    const allProducts = await ctx.db.query("products").collect();
    const productsWithCategories = allProducts.filter(p => p.categories && p.categories.length > 0);

    // Count products per sector by matching their categories to sector OFF tags
    const sectorCounts = new Map<string, number>();
    
    for (const product of productsWithCategories) {
      if (!product.categories) continue;
      
      let matchedSector: string | null = null;
      
      for (const cat of product.categories) {
        if (matchedSector) break;
        
        const normalizedCat = cat.replace(/^en:/, "");
        
        for (const sector of allSectors) {
          const sectorTags = SECTOR_OFF_TAGS[sector.slug] || [];
          
          const matches = sectorTags.some(tag => {
            const normalizedTag = tag.replace(/^en:/, "");
            return normalizedCat === normalizedTag || 
                   normalizedCat.startsWith(normalizedTag + "-") ||
                   cat === tag ||
                   cat.startsWith(tag + "-");
          });
          
          if (matches) {
            matchedSector = sector.slug;
            break;
          }
        }
      }
      
      if (matchedSector) {
        sectorCounts.set(matchedSector, (sectorCounts.get(matchedSector) || 0) + 1);
      }
    }

    // Get recent observations (last 24 hours) for dynamic ordering
    const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;
    const allObservations = await ctx.db.query("priceObservations").collect();
    const recentObservations = allObservations.filter(o => o.observedAt > oneDayAgo);
    
    const sectorObservations = new Map<string, number>();
    const sectorRecentObservations = new Map<string, number>();
    
    // Cache product lookups
    const productCache = new Map<string, typeof productsWithCategories[0] | null>();
    
    for (const obs of allObservations) {
      if (!obs.productId) continue;
      
      const productIdStr = obs.productId as unknown as string;
      let product = productCache.get(productIdStr);
      if (product === undefined) {
        product = await ctx.db.get(obs.productId) ?? null;
        productCache.set(productIdStr, product);
      }
      
      if (!product?.categories) continue;
      
      let matchedSector: string | null = null;
      
      for (const cat of product.categories) {
        if (matchedSector) break;
        
        const normalizedCat = cat.replace(/^en:/, "");
        
        for (const sector of allSectors) {
          const sectorTags = SECTOR_OFF_TAGS[sector.slug] || [];
          const matches = sectorTags.some(tag => {
            const normalizedTag = tag.replace(/^en:/, "");
            return normalizedCat === normalizedTag || 
                   normalizedCat.startsWith(normalizedTag + "-") ||
                   cat === tag ||
                   cat.startsWith(tag + "-");
          });
          
          if (matches) {
            matchedSector = sector.slug;
            break;
          }
        }
      }
      
      if (matchedSector) {
        sectorObservations.set(matchedSector, (sectorObservations.get(matchedSector) || 0) + 1);
        
        // Count recent observations separately for dynamic ordering
        if (obs.observedAt > oneDayAgo) {
          sectorRecentObservations.set(matchedSector, (sectorRecentObservations.get(matchedSector) || 0) + 1);
        }
      }
    }

    // Build results: fixed sectors first, then dynamic sorted by recent activity
    const fixedResults = FIXED_SECTORS.map((s) => ({
      id: s.slug,
      name: s.name,
      slug: s.slug,
      value: 0,
      change: 0,
      direction: "flat" as const,
      products: sectorCounts.get(s.slug) || 0,
      observations: sectorObservations.get(s.slug) || 0,
      recentObservations: sectorRecentObservations.get(s.slug) || 0,
    }));

    // Sort dynamic sectors by: recent observations > total observations > product count
    const dynamicResults = DYNAMIC_SECTORS.map((s) => ({
      id: s.slug,
      name: s.name,
      slug: s.slug,
      value: 0,
      change: 0,
      direction: "flat" as const,
      products: sectorCounts.get(s.slug) || 0,
      observations: sectorObservations.get(s.slug) || 0,
      recentObservations: sectorRecentObservations.get(s.slug) || 0,
    })).sort((a, b) => {
      // First by recent observations (today's activity)
      if (b.recentObservations !== a.recentObservations) {
        return b.recentObservations - a.recentObservations;
      }
      // Then by total observations
      if (b.observations !== a.observations) {
        return b.observations - a.observations;
      }
      // Finally by product count
      return b.products - a.products;
    });

    // Return fixed sectors followed by sorted dynamic sectors
    return [...fixedResults, ...dynamicResults];
  },
});

// ────────────────────────────────────────────────────────────────────────────
// PRICE MOVERS  (biggest gainers/losers)
// ────────────────────────────────────────────────────────────────────────────

export const getPriceMovers = query({
  args: { hours: v.optional(v.number()), limit: v.optional(v.number()) },
  handler: async (ctx, { hours = 168, limit = 10 }) => {
    const cutoff = Date.now() - hours * 3_600_000;
    const changes = await ctx.db.query("priceChangeEvents").collect();
    const recent = changes.filter((c) => c.detectedAt > cutoff);

    const byProduct = new Map<string, (typeof recent)[0]>();
    for (const c of recent) {
      const key = c.productId as unknown as string;
      const existing = byProduct.get(key);
      if (!existing || Math.abs(c.changePercent) > Math.abs(existing.changePercent)) {
        byProduct.set(key, c);
      }
    }

    const sorted = [...byProduct.values()].sort(
      (a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent)
    );

    const movers = [];
    for (const ch of sorted.slice(0, limit * 2)) {
      const product = await ctx.db.get(ch.productId);
      if (!product) continue;
      const store = await ctx.db.get(ch.storeId);
      movers.push({
        productId: ch.productId,
        name: product.name || product.upc,
        brand: product.brand,
        upc: product.upc,
        storeName: store?.displayName || store?.name,
        oldCents: ch.previousPriceCents,
        newCents: ch.newPriceCents,
        changeCents: ch.changeCents,
        changePct: ch.changePercent,
        type: ch.changeType,
        detectedAt: ch.detectedAt,
      });
      if (movers.length >= limit) break;
    }

    return {
      gainers: movers.filter((m) => m.changePct > 0),
      losers: movers.filter((m) => m.changePct < 0),
      totalChanges: recent.length,
    };
  },
});

// ────────────────────────────────────────────────────────────────────────────
// STORE EXCHANGES  (stores as trading venues — like exchange cards)
// ────────────────────────────────────────────────────────────────────────────

export const getStoreExchanges = query({
  args: {},
  handler: async (ctx) => {
    const chains = await ctx.db.query("storeChains").collect();
    const stores = await ctx.db.query("stores").collect();
    const storeProducts = await ctx.db.query("storeProducts").collect();
    const micro = await ctx.db.query("storeMicrostructure").collect();

    return chains.map((chain) => {
      const chainStores = stores.filter((s) => s.chainId === chain._id);
      const locationCount = chainStores.filter((s) => s.kind === "location").length;
      const chainStoreIds = new Set(chainStores.map((s) => s._id));

      const chainProducts = storeProducts.filter((sp) => chainStoreIds.has(sp.storeId));
      const prices = chainProducts.map((sp) => sp.priceCents);
      const avgPrice = prices.length > 0 ? Math.round(prices.reduce((a, b) => a + b, 0) / prices.length) : null;

      const chainMicro = micro.find((m) => chainStoreIds.has(m.storeId));

      return {
        chainId: chain._id,
        name: chain.name,
        slug: chain.slug,
        logoUrl: chain.logoUrl ?? null,
        locations: locationCount,
        productsTracked: chainProducts.length,
        avgPriceCents: avgPrice,
        pricingTier: chainMicro?.pricingTier ?? null,
        avgVsMarket: chainMicro?.avgPriceVsMarket ?? null,
        liquidity: chainMicro?.dataLiquidityScore ?? null,
      };
    }).sort((a, b) => b.productsTracked - a.productsTracked);
  },
});

// ────────────────────────────────────────────────────────────────────────────
// RECENT ACTIVITY  (live feed of community scans)
// ────────────────────────────────────────────────────────────────────────────

export const getRecentActivity = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, { limit = 15 }) => {
    const obs = await ctx.db.query("priceObservations").order("desc").take(limit);

    return await Promise.all(
      obs.map(async (o) => {
        const product = o.productId ? await ctx.db.get(o.productId) : null;
        const store = await ctx.db.get(o.storeId);
        const chain = store?.chainId ? await ctx.db.get(store.chainId) : null;
        return {
          id: o._id,
          productName: product?.name || "Unknown product",
          brand: product?.brand,
          storeName: store?.displayName || store?.name || "Unknown store",
          chainName: chain?.name,
          priceCents: o.priceCents,
          source: o.source,
          observedAt: o.observedAt,
        };
      })
    );
  },
});

// ────────────────────────────────────────────────────────────────────────────
// TOP PRODUCTS TABLE  (most-tracked products with price spread)
// ────────────────────────────────────────────────────────────────────────────

export const getTopProducts = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, { limit = 20 }) => {
    const storeProducts = await ctx.db.query("storeProducts").collect();
    const products = await ctx.db.query("products").collect();

    // Group storeProducts by productId
    const byProduct = new Map<string, number[]>();
    for (const sp of storeProducts) {
      const key = sp.productId as unknown as string;
      if (!byProduct.has(key)) byProduct.set(key, []);
      byProduct.get(key)!.push(sp.priceCents);
    }

    // Sort by observation count (number of stores carrying it)
    const ranked = [...byProduct.entries()]
      .sort(([, a], [, b]) => b.length - a.length)
      .slice(0, limit);

    const productMap = new Map(products.map((p) => [p._id as unknown as string, p]));

    return ranked.map(([pid, prices]) => {
      const product = productMap.get(pid);
      const avg = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length);
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      return {
        productId: pid,
        name: product?.name || "Unknown",
        brand: product?.brand,
        upc: product?.upc,
        avgCents: avg,
        minCents: min,
        maxCents: max,
        spread: max - min,
        storeCount: prices.length,
      };
    });
  },
});

// ────────────────────────────────────────────────────────────────────────────
// REGIONAL MARKETS  (geographic regions)
// ────────────────────────────────────────────────────────────────────────────

export const getRegionalMarkets = query({
  args: {},
  handler: async (ctx) => {
    const regions = await ctx.db.query("marketRegions").collect();
    const activeRegions = regions.filter((r) => r.isActive);

    return await Promise.all(
      activeRegions.map(async (region) => {
        const memberships = await ctx.db
          .query("storeRegionMemberships")
          .withIndex("by_region", (q) => q.eq("regionId", region._id))
          .collect();

        const index = await ctx.db
          .query("priceIndices")
          .withIndex("by_region", (q) => q.eq("regionId", region._id))
          .first();

        return {
          id: region._id,
          name: region.name,
          slug: region.slug,
          type: region.regionType,
          storeCount: memberships.length || region.storeCount || 0,
          indexValue: index?.currentValue ?? null,
          indexChange: index?.changePercent ?? null,
        };
      })
    );
  },
});

// ────────────────────────────────────────────────────────────────────────────
// MARKET OVERVIEW (backward compat)
// ────────────────────────────────────────────────────────────────────────────

export const getMarketOverview = query({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const h24 = now - 86_400_000;
    const totalProducts = (await ctx.db.query("products").collect()).length;
    const totalStores = (await ctx.db.query("stores").collect()).length;
    const allObs = await ctx.db.query("priceObservations").collect();
    const recentObs = allObs.filter((o) => o.observedAt > h24).length;
    const recentChanges = (await ctx.db.query("priceChangeEvents").collect()).filter((c) => c.detectedAt > h24).length;
    return {
      totalProducts,
      totalStores,
      recentObservations24h: recentObs,
      recentPriceChanges24h: recentChanges,
      marketStatus: recentObs > 100 ? "active" : "moderate",
      lastUpdatedAt: now,
    };
  },
});
