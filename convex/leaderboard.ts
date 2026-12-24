import { query } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import {
  DEFAULT_AVATAR_CUSTOMIZATION,
  type AvatarCustomization,
} from "../lib/avatarCustomization";

/**
 * Leaderboard entry with ranking and aggregated stats
 */
export interface LeaderboardEntry {
  rank: number;
  userId: Id<"users">;
  screenName: string;
  avatarId: string;
  equippedCosmetics: string[];
  avatarCustomization: AvatarCustomization;
  totalObservations: number;
  totalPoints: number;
  photoVerified: number;
  corroborated: number;
  streak: number;
  communityPoints: number;
}

/**
 * Get top price contributors for a given period.
 *
 * Logic:
 * 1. Define period cutoff (7d, 30d, or all-time)
 * 2. Query contributionLog for price_scan entries within period
 * 3. Group by userId, aggregate observations, points, photo verified, corroborated
 * 4. Join with profiles (screenName, avatarId) and userStats (streak, communityPoints)
 * 5. Sort by totalObservations DESC
 * 6. Return top N with rank
 */
export const getTopPriceContributors = query({
  args: {
    period: v.union(v.literal("week"), v.literal("month"), v.literal("allTime")),
    limit: v.number(),
  },
  handler: async (ctx, { period, limit }) => {
    // Step 1: Calculate period cutoff
    const now = Date.now();
    const periodCutoff = (() => {
      switch (period) {
        case "week":
          return now - 7 * 24 * 60 * 60 * 1000; // 7 days ago
        case "month":
          return now - 30 * 24 * 60 * 60 * 1000; // 30 days ago
        case "allTime":
          return 0; // No cutoff
      }
    })();

    // Step 2: Query contributionLog for price_scan entries
    const allContributions = await ctx.db
      .query("contributionLog")
      .collect();
    
    const contributions = allContributions.filter((contribution) => contribution.type === "price_scan");

    // Filter by period and group by userId
    const userAggregates = new Map<
      string,
      {
        userId: Id<"users">;
        totalObservations: number;
        totalPoints: number;
        photoVerifiedCount: number;
        corroboratedCount: number;
      }
    >();

    for (const contrib of contributions) {
      if (contrib.createdAt < periodCutoff) {
        continue;
      }

      const userId = contrib.userId;
      const existing = userAggregates.get(userId.toString());

      if (existing) {
        existing.totalObservations += 1;
        existing.totalPoints += contrib.pointsEarned;
      } else {
        userAggregates.set(userId.toString(), {
          userId,
          totalObservations: 1,
          totalPoints: contrib.pointsEarned,
          photoVerifiedCount: 0,
          corroboratedCount: 0,
        });
      }
    }

    // Step 3: For each user, get photo verified and corroborated counts
    // We need to query priceObservations to check dataQualityFlags and corroboration
    for (const [, agg] of userAggregates) {
      // priceObservations.ownerKey holds the *Clerk* user id (see
      // convex/lib/auth.ts resolveOwner), not the users table id. Joining on
      // `userId.toString()` never matched, so these counts were always 0.
      const userId = agg.userId;
      const user = await ctx.db.get(userId);
      if (!user) continue;

      const observations = await ctx.db
        .query("priceObservations")
        .withIndex("by_owner", (q) => q.eq("ownerKey", user.clerkUserId))
        .collect();

      let photoVerifiedCount = 0;
      let corroboratedCount = 0;

      for (const obs of observations) {
        if (obs.observedAt < periodCutoff) {
          continue;
        }

        // Count photo verified
        if (
          obs.dataQualityFlags &&
          obs.dataQualityFlags.includes("photo_verified")
        ) {
          photoVerifiedCount += 1;
        }

        // Count corroborated (corroborationCount > 0)
        if (obs.corroborationCount && obs.corroborationCount > 0) {
          corroboratedCount += 1;
        }
      }

      agg.photoVerifiedCount = photoVerifiedCount;
      agg.corroboratedCount = corroboratedCount;
    }

    // Step 4: Fetch user profiles and stats, build leaderboard entries
    const entries: LeaderboardEntry[] = [];

    for (const [, agg] of userAggregates) {
      const userId = agg.userId;

      // Get profile for screenName and avatarId
      const profile = await ctx.db
        .query("profiles")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .unique();

      if (!profile) {
        // Skip users without profiles
        continue;
      }

      // Get userStats for streak and communityPoints
      const stats = await ctx.db
        .query("userStats")
        .withIndex("by_userId", (q) => q.eq("userId", userId))
        .unique();

      const equippedCosmeticRows = (
        await ctx.db
          .query("userCosmetics")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .collect()
      ).filter((cosmetic) => cosmetic.equipped);
      const equippedCosmetics = (
        await Promise.all(
          equippedCosmeticRows.map((row) => ctx.db.get(row.cosmeticId)),
        )
      ).flatMap((cosmetic) => (cosmetic ? [cosmetic.slug] : []));
      const avatarLoadout = await ctx.db
        .query("avatarLoadouts")
        .withIndex("by_user", (q) => q.eq("userId", userId))
        .unique();
      const avatarCustomization: AvatarCustomization = avatarLoadout
        ? {
            schemaVersion: 1,
            parts: avatarLoadout.parts,
            colors: avatarLoadout.colors,
          }
        : DEFAULT_AVATAR_CUSTOMIZATION;

      entries.push({
        rank: 0, // Will be set after sorting
        userId,
        screenName: profile.screenName,
        avatarId: profile.avatarId,
        equippedCosmetics,
        avatarCustomization,
        totalObservations: agg.totalObservations,
        totalPoints: agg.totalPoints,
        photoVerified: agg.photoVerifiedCount,
        corroborated: agg.corroboratedCount,
        streak: stats?.streakDays ?? 0,
        communityPoints: stats?.communityPoints ?? 0,
      });
    }

    // Step 5: Sort by totalObservations DESC
    entries.sort((a, b) => b.totalObservations - a.totalObservations);

    // Step 6: Add ranks and return top N
    const topEntries = entries.slice(0, limit).map((entry, index) => ({
      ...entry,
      rank: index + 1,
    }));

    return topEntries;
  },
});
