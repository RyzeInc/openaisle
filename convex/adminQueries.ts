/**
 * convex/adminQueries.ts
 * 
 * Comprehensive admin queries for the backoffice dashboard
 * Collects data from all tables for monitoring and export
 */

import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin } from "./lib/auth";

/**
 * Get comprehensive stats across all tables
 */
export const getFullStats = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    // Products
    const allProducts = await ctx.db.query("products").collect();
    const productsWithImages = allProducts.filter(p => p.imageUrl);
    const productsFromOFF = allProducts.filter(p => p.source === "openfoodfacts");
    const productsManual = allProducts.filter(p => p.source === "manual");
    const productsPending = allProducts.filter(p => p.moderationStatus === "pending");

    // Price observations
    const allPriceObs = await ctx.db.query("priceObservations").collect();
    const scanPrices = allPriceObs.filter(p => p.source === "scan");
    const manualPrices = allPriceObs.filter(p => p.source === "manual");
    
    // Store products (denormalized)
    const allStoreProducts = await ctx.db.query("storeProducts").collect();

    // Stores and chains
    const allStores = await ctx.db.query("stores").collect();
    const allChains = await ctx.db.query("storeChains").collect();

    // Training scans
    const allTrainingScans = await ctx.db.query("trainingScans").collect();
    const correctedScans = allTrainingScans.filter(s => s.userCorrected);
    const pendingTraining = allTrainingScans.filter(s => !s.usedForTraining);

    // Users
    const allUsers = await ctx.db.query("users").collect();
    
    // Baskets
    const allBaskets = await ctx.db.query("baskets").collect();
    const allBasketItems = await ctx.db.query("basketItems").collect();

    // Posts and engagement
    const allPosts = await ctx.db.query("posts").collect();
    const allComments = await ctx.db.query("comments").collect();
    const allLikes = await ctx.db.query("likes").collect();

    // Contribution log
    const allContributions = await ctx.db.query("contributionLog").collect();

    return {
      // Products
      products: {
        total: allProducts.length,
        withImages: productsWithImages.length,
        fromOFF: productsFromOFF.length,
        manual: productsManual.length,
        pendingModeration: productsPending.length,
      },
      // Prices
      prices: {
        totalObservations: allPriceObs.length,
        fromScans: scanPrices.length,
        manual: manualPrices.length,
        storeProductSnapshots: allStoreProducts.length,
      },
      // Stores
      stores: {
        totalStores: allStores.length,
        chains: allChains.length,
      },
      // Training ML
      training: {
        totalScans: allTrainingScans.length,
        corrections: correctedScans.length,
        errorRate: allTrainingScans.length > 0 
          ? (correctedScans.length / allTrainingScans.length * 100).toFixed(1)
          : 0,
        pendingForTraining: pendingTraining.length,
        readyForTraining: pendingTraining.filter(s => s.userCorrected).length >= 50,
      },
      // Users
      users: {
        total: allUsers.length,
        active: allUsers.filter(u => u.status === "active").length,
      },
      // Baskets
      baskets: {
        total: allBaskets.length,
        totalItems: allBasketItems.length,
      },
      // Community
      community: {
        posts: allPosts.length,
        comments: allComments.length,
        likes: allLikes.length,
      },
      // Contributions
      contributions: {
        total: allContributions.length,
        byType: {
          priceScans: allContributions.filter(c => c.type === "price_scan").length,
          priceUpdates: allContributions.filter(c => c.type === "price_update").length,
          newProducts: allContributions.filter(c => c.type === "new_product").length,
          photoEvidence: allContributions.filter(c => c.type === "photo_evidence").length,
        },
      },
      // Timestamps
      lastUpdated: Date.now(),
    };
  },
});

/**
 * Get recent price scans with product details
 */
export const getRecentPriceScans = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const limit = args.limit ?? 50;
    
    const observations = await ctx.db
      .query("priceObservations")
      .order("desc")
      .take(limit);

    // Enrich with product and store info
    const enriched = await Promise.all(
      observations.map(async (obs) => {
        const product = obs.productId 
          ? await ctx.db.get(obs.productId)
          : null;
        const store = await ctx.db.get(obs.storeId);
        const chain = store?.chainId 
          ? await ctx.db.get(store.chainId)
          : null;

        return {
          _id: obs._id,
          priceCents: obs.priceCents,
          priceBasis: obs.priceBasis,
          unitPriceCents: obs.unitPriceCents,
          unitBasis: obs.unitBasis,
          matchConfidence: obs.matchConfidence,
          matchMethod: obs.matchMethod,
          source: obs.source,
          observedAt: obs.observedAt,
          product: product ? {
            upc: product.upc,
            name: product.name,
            brand: product.brand,
          } : null,
          store: store ? {
            name: store.name,
            chainName: chain?.name,
          } : null,
        };
      })
    );

    return enriched;
  },
});

/**
 * Get recent training scans (without images for speed)
 */
export const getRecentTrainingScans = query({
  args: {
    limit: v.optional(v.number()),
    correctionsOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const limit = args.limit ?? 50;
    
    let scans = await ctx.db
      .query("trainingScans")
      .order("desc")
      .take(limit * 2); // Take more to filter

    if (args.correctionsOnly) {
      scans = scans.filter(s => s.userCorrected);
    }

    // Enrich with product info
    const enriched = await Promise.all(
      scans.slice(0, limit).map(async (scan) => {
        let productName = "Unknown";
        let productBrand = undefined;
        
        if (scan.barcode) {
          const product = await ctx.db
            .query("products")
            .withIndex("by_upc", (q) => q.eq("upc", scan.barcode!))
            .unique();
          if (product) {
            productName = product.name || `UPC ${product.upc}`;
            productBrand = product.brand;
          }
        }

        return {
          _id: scan._id,
          detectedPrice: scan.detectedPrice,
          correctedPrice: scan.correctedPrice,
          detectedConfidence: scan.detectedConfidence,
          userCorrected: scan.userCorrected,
          barcode: scan.barcode,
          productName,
          productBrand,
          storeId: scan.storeId,
          modelVersion: scan.modelVersion,
          timestamp: scan.timestamp,
          usedForTraining: scan.usedForTraining,
          imageHash: scan.imageHash,
          imageBase64: scan.imageBase64, // Include image for display
        };
      })
    );

    return enriched;
  },
});

/**
 * Get products with images for image management
 */
export const getProductsWithImages = query({
  args: {
    limit: v.optional(v.number()),
    source: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const limit = args.limit ?? 100;
    
    let products = await ctx.db.query("products").collect();
    
    // Filter by source if specified
    if (args.source) {
      products = products.filter(p => p.source === args.source);
    }
    
    // Filter to only those with images
    products = products.filter(p => p.imageUrl || p.submittedImageStorageId);
    
    // Sort by updatedAt descending
    products.sort((a, b) => b.updatedAt - a.updatedAt);
    
    return products.slice(0, limit).map(p => ({
      _id: p._id,
      upc: p.upc,
      name: p.name,
      brand: p.brand,
      imageUrl: p.imageUrl,
      imageUrlSmall: p.imageUrlSmall,
      imageUrlOriginal: p.imageUrlOriginal,
      submittedImageStorageId: p.submittedImageStorageId,
      source: p.source,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));
  },
});

/**
 * Get a single training scan with image (for detailed view)
 */
export const getTrainingScanWithImage = query({
  args: {
    scanId: v.id("trainingScans"),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const scan = await ctx.db.get(args.scanId);
    if (!scan) return null;
    
    return {
      _id: scan._id,
      imageBase64: scan.imageBase64,
      driveFileId: scan.driveFileId,
      driveUrl: scan.driveUrl,
      driveViewLink: scan.driveViewLink,
      imageCategory: scan.imageCategory,
      detectedPrice: scan.detectedPrice,
      correctedPrice: scan.correctedPrice,
      detectedConfidence: scan.detectedConfidence,
      userCorrected: scan.userCorrected,
      barcode: scan.barcode,
      storeId: scan.storeId,
      modelVersion: scan.modelVersion,
      timestamp: scan.timestamp,
      usedForTraining: scan.usedForTraining,
    };
  },
});

/**
 * Export all training data (for ML script)
 */
export const exportAllTrainingData = query({
  args: {
    includeUsed: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    let scans = await ctx.db.query("trainingScans").collect();
    
    if (!args.includeUsed) {
      scans = scans.filter(s => !s.usedForTraining);
    }

    return {
      exportedAt: new Date().toISOString(),
      totalSamples: scans.length,
      corrections: scans.filter(s => s.userCorrected).length,
      samples: scans.map(scan => ({
        id: scan._id,
        image_base64: scan.imageBase64,
        detected_price: scan.detectedPrice,
        correct_price: scan.userCorrected ? scan.correctedPrice : scan.detectedPrice,
        detected_confidence: scan.detectedConfidence,
        store_id: scan.storeId,
        barcode: scan.barcode,
        model_version: scan.modelVersion,
        was_correction: scan.userCorrected,
        timestamp: scan.timestamp,
      })),
    };
  },
});

/**
 * Get store chain summary with store counts and price counts
 */
export const getStoreChainSummary = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const chains = await ctx.db.query("storeChains").collect();
    const stores = await ctx.db.query("stores").collect();
    const storeProducts = await ctx.db.query("storeProducts").collect();

    return chains.map(chain => {
      const chainStores = stores.filter(s => s.chainId === chain._id);
      const chainStoreIds = chainStores.map(s => s._id);
      const chainProducts = storeProducts.filter(sp => 
        chainStoreIds.some(id => id === sp.storeId)
      );

      return {
        _id: chain._id,
        name: chain.name,
        slug: chain.slug,
        storeCount: chainStores.length,
        priceCount: chainProducts.length,
        createdAt: chain.createdAt,
      };
    });
  },
});

/**
 * Get image storage stats 
 */
export const getImageStats = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const products = await ctx.db.query("products").collect();
    const trainingScans = await ctx.db.query("trainingScans").collect();
    
    // Product images
    const offImages = products.filter(p => p.imageUrl && p.source === "openfoodfacts");
    const manualImages = products.filter(p => p.submittedImageStorageId);
    const ingredientImages = products.filter(p => p.imageIngredientsUrl);
    const nutritionImages = products.filter(p => p.imageNutritionUrl);
    
    // Training scan images - estimate size from base64 length
    // base64 is ~1.37x the binary size
    const trainingScanImageSizes = trainingScans.map(s => 
      s.imageBase64 ? Math.round(s.imageBase64.length * 0.73 / 1024) : 0
    );
    const totalTrainingImageSizeKB = trainingScanImageSizes.reduce((a, b) => a + b, 0);

    return {
      productImages: {
        fromOFF: offImages.length,
        userSubmitted: manualImages.length,
        ingredients: ingredientImages.length,
        nutrition: nutritionImages.length,
        total: offImages.length + manualImages.length,
      },
      trainingImages: {
        total: trainingScans.length,
        estimatedSizeKB: totalTrainingImageSizeKB,
        estimatedSizeMB: Math.round(totalTrainingImageSizeKB / 1024 * 10) / 10,
      },
    };
  },
});

/**
 * Get daily activity for charts
 */
export const getDailyActivity = query({
  args: {
    days: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const days = args.days ?? 30;
    const now = Date.now();
    const startTime = now - (days * 24 * 60 * 60 * 1000);
    
    const priceObs = await ctx.db.query("priceObservations").collect();
    const trainingScans = await ctx.db.query("trainingScans").collect();
    
    // Filter to date range
    const recentPrices = priceObs.filter(p => p.observedAt >= startTime);
    const recentTraining = trainingScans.filter(s => s.timestamp >= startTime);
    
    // Group by day
    const dailyData: Record<string, { priceScans: number; trainingScans: number; corrections: number }> = {};
    
    for (let i = 0; i < days; i++) {
      const date = new Date(now - (i * 24 * 60 * 60 * 1000));
      const dateStr = date.toISOString().split('T')[0];
      dailyData[dateStr] = { priceScans: 0, trainingScans: 0, corrections: 0 };
    }
    
    recentPrices.forEach(p => {
      const dateStr = new Date(p.observedAt).toISOString().split('T')[0];
      if (dailyData[dateStr]) {
        dailyData[dateStr].priceScans++;
      }
    });
    
    recentTraining.forEach(s => {
      const dateStr = new Date(s.timestamp).toISOString().split('T')[0];
      if (dailyData[dateStr]) {
        dailyData[dateStr].trainingScans++;
        if (s.userCorrected) {
          dailyData[dateStr].corrections++;
        }
      }
    });
    
    // Convert to array sorted by date
    return Object.entries(dailyData)
      .map(([date, data]) => ({ date, ...data }))
      .sort((a, b) => a.date.localeCompare(b.date));
  },
});

/**
 * Delete all price scans
 */
export const deleteAllPriceScans = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const scans = await ctx.db.query("priceObservations").collect();
    let deleted = 0;
    for (const scan of scans) {
      await ctx.db.delete(scan._id);
      deleted++;
    }
    return { deleted, message: `Deleted ${deleted} price scans` };
  },
});

/**
 * Delete all training scans
 */
export const deleteAllTrainingScans = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const scans = await ctx.db.query("trainingScans").collect();
    let deleted = 0;
    for (const scan of scans) {
      await ctx.db.delete(scan._id);
      deleted++;
    }
    return { deleted, message: `Deleted ${deleted} training scans` };
  },
});

/**
 * Delete all images (clears image references from products)
 */
export const deleteAllImages = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const products = await ctx.db.query("products").collect();
    let updated = 0;
    for (const product of products) {
      if (product.imageUrl || product.submittedImageStorageId) {
        await ctx.db.patch(product._id, {
          imageUrl: undefined,
          imageUrlSmall: undefined,
          imageUrlOriginal: undefined,
          submittedImageStorageId: undefined,
        });
        updated++;
      }
    }
    return { updated, message: `Updated ${updated} products to remove images` };
  },
});

/**
 * Delete all products
 */
export const deleteAllProducts = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const products = await ctx.db.query("products").collect();
    let deleted = 0;
    for (const product of products) {
      await ctx.db.delete(product._id);
      deleted++;
    }
    return { deleted, message: `Deleted ${deleted} products` };
  },
});

/**
 * Get all products for the products page
 */
export const getAllProducts = query({
  args: {
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const limit = args.limit ?? 100;
    const products = await ctx.db.query("products").collect();

    return products.slice(0, limit).map(p => ({
      _id: p._id,
      upc: p.upc,
      name: p.name,
      brand: p.brand,
      imageUrl: p.imageUrl,
      imageUrlSmall: p.imageUrlSmall,
      imageUrlOriginal: p.imageUrlOriginal,
      source: p.source,
      productType: p.productType,
      categories: p.categories,
      nutriscoreGrade: p.nutriscoreGrade,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));
  },
});

/**
 * Update a product's display name
 */
export const updateProductName = mutation({
  args: {
    productId: v.id("products"),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await ctx.db.patch(args.productId, {
      name: args.name,
      updatedAt: Date.now(),
    });
    return { success: true };
  },
});

/**
 * Update a product's display image
 */
export const updateProductImage = mutation({
  args: {
    productId: v.id("products"),
    imageUrl: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await ctx.db.patch(args.productId, {
      imageUrl: args.imageUrl,
      updatedAt: Date.now(),
    });
    return { success: true };
  },
});

/**
 * Delete specific products by IDs
 */
export const deleteProducts = mutation({
  args: {
    productIds: v.array(v.id("products")),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    let deleted = 0;
    for (const id of args.productIds) {
      await ctx.db.delete(id);
      deleted++;
    }
    return { deleted, message: `Deleted ${deleted} products` };
  },
});
