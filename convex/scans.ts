/* eslint-disable @typescript-eslint/no-explicit-any */
import { mutation, type MutationCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Id, Doc } from "./_generated/dataModel";

// Helper to record contribution and check badges
async function recordPriceContribution(
  ctx: MutationCtx,
  ownerKey: string,
  isNewProduct: boolean,
  hasPhoto: boolean
): Promise<void> {
  // Find user by clerkUserId (ownerKey)
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkUserId", (q: any) => q.eq("clerkUserId", ownerKey))
    .first();
  
  if (!user) return; // Anonymous user or device-only user
  
  const now = Date.now();
  const today = new Date().toISOString().split("T")[0];
  
  // Calculate points
  const basePoints = isNewProduct ? 10 : 5;
  const photoBonus = hasPhoto ? 2 : 0;
  const pointsEarned = basePoints + photoBonus;
  
  // Log the contribution
  const contributionType = isNewProduct ? "new_product" : "price_scan";
  await ctx.db.insert("contributionLog", {
    userId: user._id,
    type: contributionType as "price_scan" | "price_update" | "new_product" | "photo_evidence" | "community_post" | "helpful_vote",
    referenceId: undefined,
    pointsEarned,
    createdAt: now,
  });
  
  // Log photo evidence separately if provided
  if (hasPhoto) {
    await ctx.db.insert("contributionLog", {
      userId: user._id,
      type: "photo_evidence",
      referenceId: undefined,
      pointsEarned: 2,
      createdAt: now,
    });
  }
  
  // Update user stats
  const stats = await ctx.db
    .query("userStats")
    .withIndex("by_userId", (q: any) => q.eq("userId", user._id))
    .first();
  
  if (stats) {
    await ctx.db.patch(stats._id, {
      communityPoints: stats.communityPoints + pointsEarned + (hasPhoto ? 2 : 0),
      contributionsCount: stats.contributionsCount + 1,
      updatedAt: now,
    });
  }
  
  // Update streak
  const existingStreak = await ctx.db
    .query("userStreaks")
    .withIndex("by_user_type", (q: any) => q.eq("userId", user._id).eq("streakType", "daily_scan"))
    .first();
  
  if (!existingStreak) {
    await ctx.db.insert("userStreaks", {
      userId: user._id,
      streakType: "daily_scan",
      currentStreak: 1,
      longestStreak: 1,
      lastActivityDate: today,
      updatedAt: now,
    });
    if (stats) {
      await ctx.db.patch(stats._id, { streakDays: 1 });
    }
  } else if (existingStreak.lastActivityDate !== today) {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const newStreak = existingStreak.lastActivityDate === yesterday 
      ? existingStreak.currentStreak + 1 
      : 1;
    const newLongest = Math.max(existingStreak.longestStreak, newStreak);
    
    await ctx.db.patch(existingStreak._id, {
      currentStreak: newStreak,
      longestStreak: newLongest,
      lastActivityDate: today,
      updatedAt: now,
    });
    
    if (stats) {
      await ctx.db.patch(stats._id, { streakDays: newStreak });
    }
  }
  
  // Check for badge unlocks
  await checkAndAwardBadgesInternal(ctx, user._id);
}

async function checkAndAwardBadgesInternal(
  ctx: MutationCtx,
  userId: Id<"users">
): Promise<void> {
  const now = Date.now();
  
  // Get contribution counts
  const contributions = await ctx.db
    .query("contributionLog")
    .withIndex("by_user", (q: any) => q.eq("userId", userId))
    .collect();
  
  const priceContributions = contributions.filter(
    (c: Doc<"contributionLog">) => c.type === "price_scan" || c.type === "price_update" || c.type === "new_product"
  ).length;
  
  // Get streak
  const streak = await ctx.db
    .query("userStreaks")
    .withIndex("by_user_type", (q: any) => q.eq("userId", userId).eq("streakType", "daily_scan"))
    .first();
  
  const currentStreak = streak?.currentStreak ?? 0;
  
  // Get all badges
  const allBadges = await ctx.db.query("badges").collect();
  
  // Get already unlocked badges
  const userBadges = await ctx.db
    .query("userBadges")
    .withIndex("by_user", (q: any) => q.eq("userId", userId))
    .collect();
  
  const unlockedBadgeIds = new Set(userBadges.map((ub: Doc<"userBadges">) => ub.badgeId));
  
  // Badge unlock logic
  const badgeConditions: Record<string, boolean> = {
    first_scan: priceContributions >= 1,
    price_pioneer: priceContributions >= 10,
    price_hunter: priceContributions >= 50,
    price_master: priceContributions >= 100,
    streak_starter: currentStreak >= 3,
    week_warrior: currentStreak >= 7,
    streak_champion: currentStreak >= 30,
  };
  
  for (const badge of allBadges) {
    if (unlockedBadgeIds.has(badge._id)) continue;
    
    const shouldUnlock = badgeConditions[badge.slug] ?? false;
    
    if (shouldUnlock) {
      await ctx.db.insert("userBadges", {
        userId,
        badgeId: badge._id,
        unlockedAt: now,
        progress: undefined,
      });
      
      // Award points for badge
      const stats = await ctx.db
        .query("userStats")
        .withIndex("by_userId", (q: any) => q.eq("userId", userId))
        .first();
      
      if (stats) {
        await ctx.db.patch(stats._id, {
          communityPoints: stats.communityPoints + badge.pointsAwarded,
          updatedAt: now,
        });
      }
    }
  }
}

/**
 * Confirm a shelf scan / update price:
 * - upserts product by UPC
 * - stores a price observation tied to store
 * - optionally adds/increments item in the user's active basket
 */
export const confirmShelfScan = mutation({
  args: {
    ownerKey: v.string(), // userId or deviceId from client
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

    // Match confidence
    matchConfidence: v.optional(v.union(v.literal("high"), v.literal("medium"), v.literal("low"))),
    matchMethod: v.optional(v.string()),

    // Optional metadata
    isStoreBrand: v.optional(v.boolean()),
    evidencePhotoUrl: v.optional(v.string()),

    // Optional: add to basket
    addToBasket: v.optional(v.boolean()),
    quantity: v.optional(v.number()),
    estimatedWeight: v.optional(v.number()), // for variable-weight items
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const fallbackName = `UPC ${args.upc}`;

    // 1) Upsert product
    const existingProduct = await ctx.db.query("products").withIndex("by_upc", (q) => q.eq("upc", args.upc)).unique();
    const productId =
      existingProduct?._id ??
      (await ctx.db.insert("products", {
        upc: args.upc,
        createdAt: now,
        updatedAt: now,
      }));

    const product = existingProduct ?? (await ctx.db.get(productId));
    const name = product?.name ?? fallbackName;
    const brand = product?.brand ?? undefined;
    const sizeText = product?.sizeText ?? undefined;
    const searchText = [name, brand, args.upc].filter(Boolean).join(" ");

    // 2) Record observation with enhanced fields
    await ctx.db.insert("priceObservations", {
      ownerKey: args.ownerKey,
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

      matchConfidence: args.matchConfidence,
      matchMethod: args.matchMethod,

      evidencePhotoUrl: args.evidencePhotoUrl,

      source: "scan",
      observedAt: now,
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
        matchConfidence: args.matchConfidence,
        observedAt: now,
        updatedAt: now,
      });
    }

    // 3) Optionally add to basket
    let basketId: Id<"baskets"> | undefined;
    
    if (args.addToBasket) {
      // Ensure active basket
      let basket = await ctx.db.query("baskets").withIndex("by_owner", (q) => q.eq("ownerKey", args.ownerKey)).first();
      if (!basket) {
        const newBasketId = await ctx.db.insert("baskets", { 
          ownerKey: args.ownerKey, 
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
    const isNewProduct = !existingProduct;
    const hasPhoto = !!args.evidencePhotoUrl;
    await recordPriceContribution(ctx, args.ownerKey, isNewProduct, hasPhoto);

    return { ok: true, productId, basketId };
  },
});

// Note: To save a price without adding to basket, call confirmShelfScan with addToBasket: false

/**
 * Confirm a receipt scan with multiple items
 * Batch saves all validated receipt items as price observations
 */
export const confirmReceiptScan = mutation({
  args: {
    ownerKey: v.string(),
    storeId: v.id("stores"),
    items: v.array(v.object({
      upc: v.string(),
      productName: v.optional(v.string()),
      priceCents: v.number(),
      priceBasis: v.optional(v.string()),
      quantity: v.optional(v.number()),
      matchConfidence: v.optional(v.union(v.literal("high"), v.literal("medium"), v.literal("low"))),
      matchMethod: v.optional(v.string()),
    })),
    receiptDate: v.optional(v.number()),
    receiptImageUrl: v.optional(v.string()),
    batchId: v.string(),
  },
  handler: async (ctx, args) => {
    const now = Date.now();
    const savedItems: Array<{ productId: Id<"products">; upc: string }> = [];
    
    for (const item of args.items) {
      // 1) Upsert product
      const existingProduct = await ctx.db
        .query("products")
        .withIndex("by_upc", (q) => q.eq("upc", item.upc))
        .unique();
      
      const productId = existingProduct?._id ??
        (await ctx.db.insert("products", {
          upc: item.upc,
          name: item.productName,
          createdAt: now,
          updatedAt: now,
        }));
      
      const product = existingProduct ?? (await ctx.db.get(productId));
      const name = product?.name || item.productName || `UPC ${item.upc}`;
      const brand = product?.brand;
      const sizeText = product?.sizeText;
      const searchText = [name, brand, item.upc].filter(Boolean).join(" ");
      
      // 2) Record observation
      await ctx.db.insert("priceObservations", {
        ownerKey: args.ownerKey,
        storeId: args.storeId,
        productId,
        catalogItemId: undefined,
        priceCents: item.priceCents,
        priceBasis: item.priceBasis || "each",
        unitPriceCents: undefined,
        unitBasis: undefined,
        sizeMin: undefined,
        sizeMax: undefined,
        sizeUnit: undefined,
        promotionText: undefined,
        promotionEffectiveCents: undefined,
        matchConfidence: item.matchConfidence,
        matchMethod: item.matchMethod || "receipt_ocr",
        evidencePhotoUrl: args.receiptImageUrl,
        source: "receipt_scan",
        observedAt: args.receiptDate || now,
      });
      
      // 3) Update storeProducts snapshot
      const existingStoreProduct = await ctx.db
        .query("storeProducts")
        .withIndex("by_store_product", (q) => 
          q.eq("storeId", args.storeId).eq("productId", productId)
        )
        .unique();
      
      const storeProductData = {
        storeId: args.storeId,
        productId,
        upc: item.upc,
        name,
        brand,
        sizeText,
        searchText,
        isStoreBrand: false,
        priceCents: item.priceCents,
        priceBasis: item.priceBasis || "each",
        unitPriceCents: undefined,
        unitBasis: undefined,
        sizeMin: undefined,
        sizeMax: undefined,
        sizeUnit: undefined,
        promotionText: undefined,
        promotionEffectiveCents: undefined,
        matchConfidence: item.matchConfidence,
        observedAt: args.receiptDate || now,
        updatedAt: now,
      };
      
      if (!existingStoreProduct) {
        await ctx.db.insert("storeProducts", storeProductData);
      } else {
        await ctx.db.patch(existingStoreProduct._id, {
          ...storeProductData,
          storeId: undefined, // Don't update immutable fields
          productId: undefined,
          upc: undefined,
        });
      }
      
      savedItems.push({ productId, upc: item.upc });
    }
    
    // 4) Track contribution
    const isNewContribution = savedItems.length > 0;
    if (isNewContribution) {
      await recordPriceContribution(ctx, args.ownerKey, false, !!args.receiptImageUrl);
    }
    
    return { ok: true, savedCount: savedItems.length, items: savedItems };
  },
});

