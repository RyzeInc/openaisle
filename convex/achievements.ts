// convex/achievements.ts
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx } from "./_generated/server";

// ============================================================================
// BADGE DEFINITIONS
// ============================================================================

export const BADGE_DEFINITIONS = [
  // Contribution badges
  {
    slug: "first_scan",
    name: "First Scan",
    description: "Submitted your first price scan",
    iconId: "scan_badge",
    category: "contribution" as const,
    tier: "bronze" as const,
    pointsAwarded: 10,
    unlockThreshold: 1,
  },
  {
    slug: "price_pioneer",
    name: "Price Pioneer",
    description: "Submitted 10 price scans",
    iconId: "pioneer_badge",
    category: "contribution" as const,
    tier: "silver" as const,
    pointsAwarded: 50,
    unlockThreshold: 10,
  },
  {
    slug: "price_hunter",
    name: "Price Hunter",
    description: "Submitted 50 price scans",
    iconId: "hunter_badge",
    category: "contribution" as const,
    tier: "gold" as const,
    pointsAwarded: 200,
    unlockThreshold: 50,
  },
  {
    slug: "price_master",
    name: "Price Master",
    description: "Submitted 100 price scans",
    iconId: "master_badge",
    category: "contribution" as const,
    tier: "platinum" as const,
    pointsAwarded: 500,
    unlockThreshold: 100,
  },
  // Streak badges
  {
    slug: "streak_starter",
    name: "Streak Starter",
    description: "Maintained a 3-day scanning streak",
    iconId: "streak_3",
    category: "streak" as const,
    tier: "bronze" as const,
    pointsAwarded: 15,
    unlockThreshold: 3,
  },
  {
    slug: "week_warrior",
    name: "Week Warrior",
    description: "Maintained a 7-day scanning streak",
    iconId: "streak_7",
    category: "streak" as const,
    tier: "silver" as const,
    pointsAwarded: 75,
    unlockThreshold: 7,
  },
  {
    slug: "streak_champion",
    name: "Streak Champion",
    description: "Maintained a 30-day scanning streak",
    iconId: "streak_30",
    category: "streak" as const,
    tier: "gold" as const,
    pointsAwarded: 300,
    unlockThreshold: 30,
  },
  // Community badges
  {
    slug: "community_voice",
    name: "Community Voice",
    description: "Made your first community post",
    iconId: "community_badge",
    category: "community" as const,
    tier: "bronze" as const,
    pointsAwarded: 10,
    unlockThreshold: 1,
  },
  {
    slug: "helpful_neighbor",
    name: "Helpful Neighbor",
    description: "Received 10 helpful votes on your contributions",
    iconId: "helpful_badge",
    category: "community" as const,
    tier: "silver" as const,
    pointsAwarded: 100,
    unlockThreshold: 10,
  },
  // Milestone badges
  {
    slug: "early_adopter",
    name: "Early Adopter",
    description: "Joined OpenAisle in its early days",
    iconId: "early_badge",
    category: "milestone" as const,
    tier: "gold" as const,
    pointsAwarded: 100,
    unlockThreshold: undefined,
  },
  {
    slug: "multi_store",
    name: "Multi-Store Shopper",
    description: "Submitted prices from 3 different stores",
    iconId: "stores_badge",
    category: "milestone" as const,
    tier: "silver" as const,
    pointsAwarded: 50,
    unlockThreshold: 3,
  },
] as const;

// ============================================================================
// AVATAR COSMETICS DEFINITIONS
// ============================================================================

export const COSMETIC_DEFINITIONS = [
  // Default cosmetics (available from start)
  {
    slug: "frame_basic",
    name: "Basic Frame",
    description: "A simple circular frame",
    type: "frame" as const,
    tier: "common" as const,
    unlockMethod: "default" as const,
  },
  {
    slug: "bg_cream",
    name: "Cream Background",
    description: "A warm cream background",
    type: "background" as const,
    tier: "common" as const,
    unlockMethod: "default" as const,
  },
  {
    slug: "bg_mint",
    name: "Mint Background",
    description: "A fresh mint green background",
    type: "background" as const,
    tier: "common" as const,
    unlockMethod: "default" as const,
  },
  // Badge-unlocked cosmetics
  {
    slug: "frame_bronze",
    name: "Bronze Frame",
    description: "A bronze-colored profile frame",
    type: "frame" as const,
    tier: "rare" as const,
    unlockMethod: "badge" as const,
    unlockRequirement: "first_scan",
  },
  {
    slug: "frame_silver",
    name: "Silver Frame",
    description: "A shimmering silver profile frame",
    type: "frame" as const,
    tier: "rare" as const,
    unlockMethod: "badge" as const,
    unlockRequirement: "price_pioneer",
  },
  {
    slug: "frame_gold",
    name: "Gold Frame",
    description: "A prestigious gold profile frame",
    type: "frame" as const,
    tier: "epic" as const,
    unlockMethod: "badge" as const,
    unlockRequirement: "price_hunter",
  },
  {
    slug: "effect_sparkle",
    name: "Sparkle Effect",
    description: "Adds a subtle sparkle to your avatar",
    type: "effect" as const,
    tier: "epic" as const,
    unlockMethod: "badge" as const,
    unlockRequirement: "price_master",
  },
  // Streak-unlocked cosmetics
  {
    slug: "accessory_fire",
    name: "Fire Streak",
    description: "A fiery streak indicator",
    type: "accessory" as const,
    tier: "rare" as const,
    unlockMethod: "streak" as const,
    unlockRequirement: "7",
  },
  {
    slug: "effect_glow",
    name: "Achievement Glow",
    description: "A warm glow around your avatar",
    type: "effect" as const,
    tier: "epic" as const,
    unlockMethod: "streak" as const,
    unlockRequirement: "30",
  },
  // Points-purchasable cosmetics
  {
    slug: "bg_gradient_sunset",
    name: "Sunset Gradient",
    description: "A beautiful sunset gradient background",
    type: "background" as const,
    tier: "rare" as const,
    unlockMethod: "points" as const,
    unlockRequirement: "100",
  },
  {
    slug: "bg_gradient_ocean",
    name: "Ocean Gradient",
    description: "A calming ocean gradient background",
    type: "background" as const,
    tier: "rare" as const,
    unlockMethod: "points" as const,
    unlockRequirement: "100",
  },
  {
    slug: "accessory_crown",
    name: "Golden Crown",
    description: "A regal golden crown accessory",
    type: "accessory" as const,
    tier: "legendary" as const,
    unlockMethod: "points" as const,
    unlockRequirement: "500",
  },
] as const;

// ============================================================================
// SEED FUNCTIONS
// ============================================================================

export const seedBadges = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    let created = 0;
    
    for (const badge of BADGE_DEFINITIONS) {
      const existing = await ctx.db
        .query("badges")
        .withIndex("by_slug", (q) => q.eq("slug", badge.slug))
        .first();
      
      if (!existing) {
        await ctx.db.insert("badges", {
          ...badge,
          createdAt: now,
        });
        created++;
      }
    }
    
    return { created, total: BADGE_DEFINITIONS.length };
  },
});

export const seedCosmetics = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    let created = 0;
    
    for (const cosmetic of COSMETIC_DEFINITIONS) {
      const existing = await ctx.db
        .query("avatarCosmetics")
        .withIndex("by_slug", (q) => q.eq("slug", cosmetic.slug))
        .first();
      
      if (!existing) {
        await ctx.db.insert("avatarCosmetics", {
          ...cosmetic,
          createdAt: now,
        });
        created++;
      }
    }
    
    return { created, total: COSMETIC_DEFINITIONS.length };
  },
});

export const seedAllAchievements = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    let badgesCreated = 0;
    let cosmeticsCreated = 0;
    
    // Seed badges
    for (const badge of BADGE_DEFINITIONS) {
      const existing = await ctx.db
        .query("badges")
        .withIndex("by_slug", (q) => q.eq("slug", badge.slug))
        .first();
      
      if (!existing) {
        await ctx.db.insert("badges", {
          ...badge,
          createdAt: now,
        });
        badgesCreated++;
      }
    }
    
    // Seed cosmetics
    for (const cosmetic of COSMETIC_DEFINITIONS) {
      const existing = await ctx.db
        .query("avatarCosmetics")
        .withIndex("by_slug", (q) => q.eq("slug", cosmetic.slug))
        .first();
      
      if (!existing) {
        await ctx.db.insert("avatarCosmetics", {
          ...cosmetic,
          createdAt: now,
        });
        cosmeticsCreated++;
      }
    }
    
    return {
      badges: { created: badgesCreated, total: BADGE_DEFINITIONS.length },
      cosmetics: { created: cosmeticsCreated, total: COSMETIC_DEFINITIONS.length },
    };
  },
});

// ============================================================================
// QUERY FUNCTIONS
// ============================================================================

export const getMyBadges = query({
  args: {},
  handler: async (ctx) => {
    try {
      const identity = await ctx.auth.getUserIdentity();
      if (!identity) return { badges: [], unlockedBadges: [] };
      
      const user = await ctx.db
        .query("users")
        .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
        .first();
      
      if (!user) return { badges: [], unlockedBadges: [] };
      
      // Get all badges
      const allBadges = await ctx.db.query("badges").collect();
      
      // If no badges exist yet, return empty
      if (allBadges.length === 0) {
        return { badges: [], unlockedBadges: [] };
      }
      
      // Get user's unlocked badges
      const userBadges = await ctx.db
        .query("userBadges")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .collect();
      
      // Use string comparison for Set since Convex IDs are objects
      const unlockedBadgeIdStrings = new Set(userBadges.map((ub) => ub.badgeId.toString()));
      
      return {
        badges: allBadges.map((badge) => ({
          ...badge,
          unlocked: unlockedBadgeIdStrings.has(badge._id.toString()),
          unlockedAt: userBadges.find((ub) => ub.badgeId.toString() === badge._id.toString())?.unlockedAt,
        })),
        unlockedBadges: userBadges,
      };
    } catch (error) {
      console.error("Error in getMyBadges:", error);
      return { badges: [], unlockedBadges: [] };
    }
  },
});

export const getMyStreaks = query({
  args: {},
  handler: async (ctx) => {
    try {
      const identity = await ctx.auth.getUserIdentity();
      if (!identity) return [];
      
      const user = await ctx.db
        .query("users")
        .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
        .first();
      
      if (!user) return [];
      
      return ctx.db
        .query("userStreaks")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .collect();
    } catch (error) {
      console.error("Error in getMyStreaks:", error);
      return [];
    }
  },
});

export const getMyCosmetics = query({
  args: {},
  handler: async (ctx) => {
    try {
      const identity = await ctx.auth.getUserIdentity();
      if (!identity) return { cosmetics: [], unlockedCosmetics: [], equipped: [] };
      
      const user = await ctx.db
        .query("users")
        .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
        .first();
      
      if (!user) return { cosmetics: [], unlockedCosmetics: [], equipped: [] };
      
      // Get all cosmetics
      const allCosmetics = await ctx.db.query("avatarCosmetics").collect();
      
      // If no cosmetics exist yet, return empty
      if (allCosmetics.length === 0) {
        return { cosmetics: [], unlockedCosmetics: [], equipped: [] };
      }
      
      // Get user's unlocked cosmetics
      const userCosmetics = await ctx.db
        .query("userCosmetics")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .collect();
      
      // Use string comparison for Set since Convex IDs are objects
      const unlockedCosmeticIdStrings = new Set(userCosmetics.map((uc) => uc.cosmeticId.toString()));
      
      // Default cosmetics are always unlocked
      const defaultCosmeticSlugs: string[] = COSMETIC_DEFINITIONS
        .filter((c) => c.unlockMethod === "default")
        .map((c) => c.slug as string);
      
      return {
        cosmetics: allCosmetics.map((cosmetic) => ({
          ...cosmetic,
          unlocked: unlockedCosmeticIdStrings.has(cosmetic._id.toString()) || defaultCosmeticSlugs.includes(cosmetic.slug),
          equipped: userCosmetics.find((uc) => uc.cosmeticId.toString() === cosmetic._id.toString())?.equipped ?? false,
        })),
        unlockedCosmetics: userCosmetics,
        equipped: userCosmetics.filter((uc) => uc.equipped),
      };
    } catch (error) {
      console.error("Error in getMyCosmetics:", error);
      return { cosmetics: [], unlockedCosmetics: [], equipped: [] };
    }
  },
});

export const getMyContributions = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, { limit = 50 }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];
    
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
      .first();
    
    if (!user) return [];
    
    return ctx.db
      .query("contributionLog")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .order("desc")
      .take(limit);
  },
});

export const getContributionStats = query({
  args: {},
  handler: async (ctx) => {
    try {
      const identity = await ctx.auth.getUserIdentity();
      if (!identity) return null;
      
      const user = await ctx.db
        .query("users")
        .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
        .first();
      
      if (!user) return null;
      
      const contributions = await ctx.db
        .query("contributionLog")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .collect();
      
      const stats = {
        totalContributions: contributions.length,
        totalPoints: contributions.reduce((sum, c) => sum + c.pointsEarned, 0),
        priceScans: contributions.filter((c) => c.type === "price_scan").length,
        priceUpdates: contributions.filter((c) => c.type === "price_update").length,
        newProducts: contributions.filter((c) => c.type === "new_product").length,
        photoEvidence: contributions.filter((c) => c.type === "photo_evidence").length,
        communityPosts: contributions.filter((c) => c.type === "community_post").length,
      };
      
      return stats;
    } catch (error) {
      console.error("Error in getContributionStats:", error);
      return null;
    }
  },
});

// ============================================================================
// CONTRIBUTION TRACKING & BADGE AWARDING
// ============================================================================

async function getUserFromOwnerKey(ctx: MutationCtx, ownerKey: string): Promise<Doc<"users"> | null> {
  // ownerKey could be clerkUserId or a device ID
  // First try to find by clerkUserId
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", ownerKey))
    .first();
  
  return user;
}

async function checkAndAwardBadges(
  ctx: MutationCtx,
  userId: Id<"users">,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _contributionType: string, // captured for logging and future extensibility
): Promise<string[]> {
  const awardedBadges: string[] = [];
  const now = Date.now();
  
  // Get user's contribution counts
  const contributions = await ctx.db
    .query("contributionLog")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  
  const priceContributions = contributions.filter(
    (c) => c.type === "price_scan" || c.type === "price_update"
  ).length;
  
  const communityPosts = contributions.filter((c) => c.type === "community_post").length;
  
  // Get user's current streaks
  const streaks = await ctx.db
    .query("userStreaks")
    .withIndex("by_user_type", (q) => q.eq("userId", userId).eq("streakType", "daily_scan"))
    .first();
  
  const currentStreak = streaks?.currentStreak ?? 0;
  
  // Get all badges
  const allBadges = await ctx.db.query("badges").collect();
  
  // Get user's already unlocked badges
  const userBadges = await ctx.db
    .query("userBadges")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  
  const unlockedBadgeIds = new Set(userBadges.map((ub) => ub.badgeId));
  
  // Check each badge for unlock conditions
  for (const badge of allBadges) {
    if (unlockedBadgeIds.has(badge._id)) continue;
    
    let shouldUnlock = false;
    
    switch (badge.slug) {
      case "first_scan":
        shouldUnlock = priceContributions >= 1;
        break;
      case "price_pioneer":
        shouldUnlock = priceContributions >= 10;
        break;
      case "price_hunter":
        shouldUnlock = priceContributions >= 50;
        break;
      case "price_master":
        shouldUnlock = priceContributions >= 100;
        break;
      case "streak_starter":
        shouldUnlock = currentStreak >= 3;
        break;
      case "week_warrior":
        shouldUnlock = currentStreak >= 7;
        break;
      case "streak_champion":
        shouldUnlock = currentStreak >= 30;
        break;
      case "community_voice":
        shouldUnlock = communityPosts >= 1;
        break;
    }
    
    if (shouldUnlock) {
      await ctx.db.insert("userBadges", {
        userId,
        badgeId: badge._id,
        unlockedAt: now,
        progress: undefined,
      });
      
      // Award points
      const stats = await ctx.db
        .query("userStats")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .first();
      
      if (stats) {
        await ctx.db.patch(stats._id, {
          communityPoints: stats.communityPoints + badge.pointsAwarded,
          updatedAt: now,
        });
      }
      
      awardedBadges.push(badge.name);
      
      // Check if badge unlocks any cosmetics
      await unlockBadgeCosmetics(ctx, userId, badge.slug);
    }
  }
  
  return awardedBadges;
}

async function unlockBadgeCosmetics(
  ctx: MutationCtx,
  userId: Id<"users">,
  badgeSlug: string
): Promise<void> {
  const now = Date.now();
  
  // Find cosmetics unlocked by this badge
  const cosmetics = await ctx.db.query("avatarCosmetics").collect();
  
  for (const cosmetic of cosmetics) {
    if (cosmetic.unlockMethod === "badge" && cosmetic.unlockRequirement === badgeSlug) {
      // Check if already unlocked
      const existing = await ctx.db
        .query("userCosmetics")
        .withIndex("by_user_cosmetic", (q) => q.eq("userId", userId).eq("cosmeticId", cosmetic._id))
        .first();
      
      if (!existing) {
        await ctx.db.insert("userCosmetics", {
          userId,
          cosmeticId: cosmetic._id,
          unlockedAt: now,
          equipped: false,
        });
      }
    }
  }
}

async function updateStreak(
  ctx: MutationCtx,
  userId: Id<"users">,
  streakType: string
): Promise<{ current: number; isNewDay: boolean }> {
  const now = Date.now();
  const today = new Date().toISOString().split("T")[0]; // "2026-01-05"
  
  const existingStreak = await ctx.db
    .query("userStreaks")
    .withIndex("by_user_type", (q) => q.eq("userId", userId).eq("streakType", streakType))
    .first();
  
  if (!existingStreak) {
    // First activity ever
    await ctx.db.insert("userStreaks", {
      userId,
      streakType,
      currentStreak: 1,
      longestStreak: 1,
      lastActivityDate: today,
      updatedAt: now,
    });
    return { current: 1, isNewDay: true };
  }
  
  if (existingStreak.lastActivityDate === today) {
    // Already logged activity today
    return { current: existingStreak.currentStreak, isNewDay: false };
  }
  
  // Check if yesterday
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split("T")[0];
  
  let newStreak: number;
  if (existingStreak.lastActivityDate === yesterday) {
    // Continuing streak
    newStreak = existingStreak.currentStreak + 1;
  } else {
    // Streak broken, starting fresh
    newStreak = 1;
  }
  
  const newLongest = Math.max(existingStreak.longestStreak, newStreak);
  
  await ctx.db.patch(existingStreak._id, {
    currentStreak: newStreak,
    longestStreak: newLongest,
    lastActivityDate: today,
    updatedAt: now,
  });
  
  // Check if streak unlocks any cosmetics
  await unlockStreakCosmetics(ctx, userId, newStreak);
  
  return { current: newStreak, isNewDay: true };
}

async function unlockStreakCosmetics(
  ctx: MutationCtx,
  userId: Id<"users">,
  streakDays: number
): Promise<void> {
  const now = Date.now();
  
  const cosmetics = await ctx.db.query("avatarCosmetics").collect();
  
  for (const cosmetic of cosmetics) {
    if (cosmetic.unlockMethod === "streak" && cosmetic.unlockRequirement) {
      const requiredStreak = parseInt(cosmetic.unlockRequirement, 10);
      if (streakDays >= requiredStreak) {
        const existing = await ctx.db
          .query("userCosmetics")
          .withIndex("by_user_cosmetic", (q) => q.eq("userId", userId).eq("cosmeticId", cosmetic._id))
          .first();
        
        if (!existing) {
          await ctx.db.insert("userCosmetics", {
            userId,
            cosmeticId: cosmetic._id,
            unlockedAt: now,
            equipped: false,
          });
        }
      }
    }
  }
}

// Main function to record a contribution and trigger badge checks
export const recordContribution = mutation({
  args: {
    ownerKey: v.string(),
    type: v.union(
      v.literal("price_scan"),
      v.literal("price_update"),
      v.literal("new_product"),
      v.literal("photo_evidence"),
      v.literal("community_post"),
      v.literal("helpful_vote")
    ),
    referenceId: v.optional(v.string()),
  },
  handler: async (ctx, { ownerKey, type, referenceId }) => {
    const user = await getUserFromOwnerKey(ctx, ownerKey);
    if (!user) {
      return { success: false, message: "User not found" };
    }
    
    const now = Date.now();
    
    // Calculate points based on contribution type
    const pointsMap: Record<string, number> = {
      price_scan: 5,
      price_update: 3,
      new_product: 10,
      photo_evidence: 2,
      community_post: 5,
      helpful_vote: 1,
    };
    
    const pointsEarned = pointsMap[type] ?? 1;
    
    // Log the contribution
    await ctx.db.insert("contributionLog", {
      userId: user._id,
      type,
      referenceId,
      pointsEarned,
      createdAt: now,
    });
    
    // Update user stats
    const stats = await ctx.db
      .query("userStats")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .first();
    
    if (stats) {
      await ctx.db.patch(stats._id, {
        communityPoints: stats.communityPoints + pointsEarned,
        contributionsCount: stats.contributionsCount + 1,
        updatedAt: now,
      });
    }
    
    // Update streak for scan-related contributions
    let streakInfo = null;
    if (type === "price_scan" || type === "price_update") {
      streakInfo = await updateStreak(ctx, user._id, "daily_scan");
      
      // Update streakDays in userStats
      if (stats && streakInfo.isNewDay) {
        await ctx.db.patch(stats._id, {
          streakDays: streakInfo.current,
        });
      }
    }
    
    // Check for new badges
    const newBadges = await checkAndAwardBadges(ctx, user._id, type);
    
    return {
      success: true,
      pointsEarned,
      newBadges,
      streak: streakInfo?.current,
    };
  },
});

// ============================================================================
// COSMETIC MANAGEMENT
// ============================================================================

export const equipCosmetic = mutation({
  args: { cosmeticId: v.id("avatarCosmetics") },
  handler: async (ctx, { cosmeticId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
      .first();
    
    if (!user) throw new Error("User not found");
    
    const cosmetic = await ctx.db.get(cosmeticId);
    if (!cosmetic) throw new Error("Cosmetic not found");
    
    // Check if user has this cosmetic unlocked (or it's a default)
    const userCosmetic = await ctx.db
      .query("userCosmetics")
      .withIndex("by_user_cosmetic", (q) => q.eq("userId", user._id).eq("cosmeticId", cosmeticId))
      .first();
    
    const isDefault = cosmetic.unlockMethod === "default";
    
    if (!userCosmetic && !isDefault) {
      throw new Error("Cosmetic not unlocked");
    }
    
    // Unequip other cosmetics of the same type
    const userCosmetics = await ctx.db
      .query("userCosmetics")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();
    
    for (const uc of userCosmetics) {
      const c = await ctx.db.get(uc.cosmeticId);
      if (c?.type === cosmetic.type && uc.equipped) {
        await ctx.db.patch(uc._id, { equipped: false });
      }
    }
    
    // Equip this cosmetic
    if (userCosmetic) {
      await ctx.db.patch(userCosmetic._id, { equipped: true });
    } else if (isDefault) {
      // Create userCosmetic record for default cosmetic
      await ctx.db.insert("userCosmetics", {
        userId: user._id,
        cosmeticId,
        unlockedAt: Date.now(),
        equipped: true,
      });
    }
    
    return { success: true };
  },
});

export const purchaseCosmetic = mutation({
  args: { cosmeticId: v.id("avatarCosmetics") },
  handler: async (ctx, { cosmeticId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
      .first();
    
    if (!user) throw new Error("User not found");
    
    const cosmetic = await ctx.db.get(cosmeticId);
    if (!cosmetic) throw new Error("Cosmetic not found");
    
    if (cosmetic.unlockMethod !== "points") {
      throw new Error("This cosmetic cannot be purchased");
    }
    
    const cost = parseInt(cosmetic.unlockRequirement ?? "0", 10);
    
    // Check if user has enough points
    const stats = await ctx.db
      .query("userStats")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .first();
    
    if (!stats || stats.communityPoints < cost) {
      throw new Error("Not enough points");
    }
    
    // Check if already unlocked
    const existing = await ctx.db
      .query("userCosmetics")
      .withIndex("by_user_cosmetic", (q) => q.eq("userId", user._id).eq("cosmeticId", cosmeticId))
      .first();
    
    if (existing) {
      throw new Error("Already owned");
    }
    
    // Deduct points and unlock
    await ctx.db.patch(stats._id, {
      communityPoints: stats.communityPoints - cost,
      updatedAt: Date.now(),
    });
    
    await ctx.db.insert("userCosmetics", {
      userId: user._id,
      cosmeticId,
      unlockedAt: Date.now(),
      equipped: false,
    });
    
    return { success: true, newBalance: stats.communityPoints - cost };
  },
});

// ============================================================================
// MIGRATION / BACKFILL FOR EXISTING USERS
// ============================================================================

/**
 * Backfill contributions for existing users based on their priceObservations.
 * This should be run once after deploying the achievements system to credit
 * existing users for their historical contributions.
 */
export const backfillExistingContributions = mutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    let usersProcessed = 0;
    let contributionsCreated = 0;
    let badgesAwarded = 0;
    
    // Get all users
    const users = await ctx.db.query("users").collect();
    
    for (const user of users) {
      const clerkUserId = user.clerkUserId;
      
      // Get all priceObservations for this user (ownerKey = clerkUserId)
      const observations = await ctx.db
        .query("priceObservations")
        .withIndex("by_owner", (q) => q.eq("ownerKey", clerkUserId))
        .collect();
      
      if (observations.length === 0) continue;
      
      // Check if we already backfilled for this user (look for existing contributionLog entries)
      const existingContribs = await ctx.db
        .query("contributionLog")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .first();
      
      if (existingContribs) {
        // Already has contributions, skip to avoid duplicates
        continue;
      }
      
      usersProcessed++;
      
      // Group observations by date to calculate streaks
      const observationDates = new Set<string>();
      
      for (const obs of observations) {
        const date = new Date(obs.observedAt).toISOString().split("T")[0];
        observationDates.add(date);
        
        // Create contribution log entry for each observation
        await ctx.db.insert("contributionLog", {
          userId: user._id,
          type: "price_scan",
          referenceId: obs._id,
          pointsEarned: 5,
          createdAt: obs.observedAt,
        });
        contributionsCreated++;
        
        // If there was photo evidence, log that too
        if (obs.evidencePhotoUrl) {
          await ctx.db.insert("contributionLog", {
            userId: user._id,
            type: "photo_evidence",
            referenceId: obs._id,
            pointsEarned: 2,
            createdAt: obs.observedAt,
          });
          contributionsCreated++;
        }
      }
      
      // Calculate total points
      const totalPoints = observations.length * 5 + 
        observations.filter(o => o.evidencePhotoUrl).length * 2;
      
      // Update userStats
      const stats = await ctx.db
        .query("userStats")
        .withIndex("by_userId", (q) => q.eq("userId", user._id))
        .first();
      
      if (stats) {
        await ctx.db.patch(stats._id, {
          communityPoints: stats.communityPoints + totalPoints,
          contributionsCount: observations.length,
          updatedAt: now,
        });
      }
      
      // Calculate and create streak record
      const sortedDates = Array.from(observationDates).sort().reverse();
      let currentStreak = 0;
      let longestStreak = 0;
      let tempStreak = 1;
      
      for (let i = 0; i < sortedDates.length; i++) {
        if (i === 0) {
          tempStreak = 1;
        } else {
          const prevDate = new Date(sortedDates[i - 1]);
          const currDate = new Date(sortedDates[i]);
          const diffDays = Math.floor((prevDate.getTime() - currDate.getTime()) / (24 * 60 * 60 * 1000));
          
          if (diffDays === 1) {
            tempStreak++;
          } else {
            longestStreak = Math.max(longestStreak, tempStreak);
            tempStreak = 1;
          }
        }
      }
      longestStreak = Math.max(longestStreak, tempStreak);
      
      // Check if most recent observation is from today or yesterday for current streak
      const today = new Date().toISOString().split("T")[0];
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split("T")[0];
      const mostRecentDate = sortedDates[0];
      
      if (mostRecentDate === today || mostRecentDate === yesterday) {
        // Recalculate current streak from most recent date
        currentStreak = 1;
        for (let i = 1; i < sortedDates.length; i++) {
          const prevDate = new Date(sortedDates[i - 1]);
          const currDate = new Date(sortedDates[i]);
          const diffDays = Math.floor((prevDate.getTime() - currDate.getTime()) / (24 * 60 * 60 * 1000));
          if (diffDays === 1) {
            currentStreak++;
          } else {
            break;
          }
        }
      }
      
      // Create streak record
      await ctx.db.insert("userStreaks", {
        userId: user._id,
        streakType: "daily_scan",
        currentStreak,
        longestStreak,
        lastActivityDate: mostRecentDate,
        updatedAt: now,
      });
      
      // Update streakDays in stats
      if (stats) {
        await ctx.db.patch(stats._id, { streakDays: currentStreak });
      }
      
      // Award badges based on contribution count
      const allBadges = await ctx.db.query("badges").collect();
      const priceContribCount = observations.length;
      
      const badgeConditions: Record<string, boolean> = {
        first_scan: priceContribCount >= 1,
        price_pioneer: priceContribCount >= 10,
        price_hunter: priceContribCount >= 50,
        price_master: priceContribCount >= 100,
        streak_starter: longestStreak >= 3,
        week_warrior: longestStreak >= 7,
        streak_champion: longestStreak >= 30,
      };
      
      for (const badge of allBadges) {
        if (badgeConditions[badge.slug]) {
          // Check if already has this badge
          const existingBadge = await ctx.db
            .query("userBadges")
            .withIndex("by_user_badge", (q) => q.eq("userId", user._id).eq("badgeId", badge._id))
            .first();
          
          if (!existingBadge) {
            await ctx.db.insert("userBadges", {
              userId: user._id,
              badgeId: badge._id,
              unlockedAt: now,
              progress: undefined,
            });
            badgesAwarded++;
            
            // Add badge points to user
            if (stats) {
              const currentStats = await ctx.db.get(stats._id);
              if (currentStats) {
                await ctx.db.patch(stats._id, {
                  communityPoints: currentStats.communityPoints + badge.pointsAwarded,
                });
              }
            }
          }
        }
      }
    }
    
    return {
      success: true,
      usersProcessed,
      contributionsCreated,
      badgesAwarded,
      message: `Backfilled ${contributionsCreated} contributions for ${usersProcessed} users, awarded ${badgesAwarded} badges`,
    };
  },
});

/**
 * Backfill contributions for a single user (useful for testing or individual migrations)
 */
export const backfillMyContributions = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");
    
    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
      .first();
    
    if (!user) throw new Error("User not found");
    
    const now = Date.now();
    
    // Check if already backfilled
    const existingContribs = await ctx.db
      .query("contributionLog")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .first();
    
    if (existingContribs) {
      return { success: false, message: "Contributions already exist for this user" };
    }
    
    // Get all priceObservations for this user
    const observations = await ctx.db
      .query("priceObservations")
      .withIndex("by_owner", (q) => q.eq("ownerKey", identity.subject))
      .collect();
    
    if (observations.length === 0) {
      return { success: true, message: "No historical observations to backfill", contributionsCreated: 0 };
    }
    
    let contributionsCreated = 0;
    const observationDates = new Set<string>();
    
    for (const obs of observations) {
      const date = new Date(obs.observedAt).toISOString().split("T")[0];
      observationDates.add(date);
      
      await ctx.db.insert("contributionLog", {
        userId: user._id,
        type: "price_scan",
        referenceId: obs._id,
        pointsEarned: 5,
        createdAt: obs.observedAt,
      });
      contributionsCreated++;
      
      if (obs.evidencePhotoUrl) {
        await ctx.db.insert("contributionLog", {
          userId: user._id,
          type: "photo_evidence",
          referenceId: obs._id,
          pointsEarned: 2,
          createdAt: obs.observedAt,
        });
        contributionsCreated++;
      }
    }
    
    // Calculate points and update stats
    const totalPoints = observations.length * 5 + 
      observations.filter(o => o.evidencePhotoUrl).length * 2;
    
    const stats = await ctx.db
      .query("userStats")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .first();
    
    if (stats) {
      await ctx.db.patch(stats._id, {
        communityPoints: stats.communityPoints + totalPoints,
        contributionsCount: observations.length,
        updatedAt: now,
      });
    }
    
    // Calculate streaks
    const sortedDates = Array.from(observationDates).sort().reverse();
    let longestStreak = 1;
    let tempStreak = 1;
    
    for (let i = 1; i < sortedDates.length; i++) {
      const prevDate = new Date(sortedDates[i - 1]);
      const currDate = new Date(sortedDates[i]);
      const diffDays = Math.floor((prevDate.getTime() - currDate.getTime()) / (24 * 60 * 60 * 1000));
      
      if (diffDays === 1) {
        tempStreak++;
      } else {
        longestStreak = Math.max(longestStreak, tempStreak);
        tempStreak = 1;
      }
    }
    longestStreak = Math.max(longestStreak, tempStreak);
    
    const today = new Date().toISOString().split("T")[0];
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const mostRecentDate = sortedDates[0];
    
    let currentStreak = 0;
    if (mostRecentDate === today || mostRecentDate === yesterday) {
      currentStreak = 1;
      for (let i = 1; i < sortedDates.length; i++) {
        const prevDate = new Date(sortedDates[i - 1]);
        const currDate = new Date(sortedDates[i]);
        const diffDays = Math.floor((prevDate.getTime() - currDate.getTime()) / (24 * 60 * 60 * 1000));
        if (diffDays === 1) {
          currentStreak++;
        } else {
          break;
        }
      }
    }
    
    await ctx.db.insert("userStreaks", {
      userId: user._id,
      streakType: "daily_scan",
      currentStreak,
      longestStreak,
      lastActivityDate: mostRecentDate,
      updatedAt: now,
    });
    
    if (stats) {
      await ctx.db.patch(stats._id, { streakDays: currentStreak });
    }
    
    // Award badges
    const allBadges = await ctx.db.query("badges").collect();
    let badgesAwarded = 0;
    
    const badgeConditions: Record<string, boolean> = {
      first_scan: observations.length >= 1,
      price_pioneer: observations.length >= 10,
      price_hunter: observations.length >= 50,
      price_master: observations.length >= 100,
      streak_starter: longestStreak >= 3,
      week_warrior: longestStreak >= 7,
      streak_champion: longestStreak >= 30,
    };
    
    for (const badge of allBadges) {
      if (badgeConditions[badge.slug]) {
        const existingBadge = await ctx.db
          .query("userBadges")
          .withIndex("by_user_badge", (q) => q.eq("userId", user._id).eq("badgeId", badge._id))
          .first();
        
        if (!existingBadge) {
          await ctx.db.insert("userBadges", {
            userId: user._id,
            badgeId: badge._id,
            unlockedAt: now,
            progress: undefined,
          });
          badgesAwarded++;
          
          if (stats) {
            const currentStats = await ctx.db.get(stats._id);
            if (currentStats) {
              await ctx.db.patch(stats._id, {
                communityPoints: currentStats.communityPoints + badge.pointsAwarded,
              });
            }
          }
        }
      }
    }
    
    return {
      success: true,
      contributionsCreated,
      badgesAwarded,
      totalPoints,
      message: `Backfilled ${contributionsCreated} contributions, awarded ${badgesAwarded} badges`,
    };
  },
});