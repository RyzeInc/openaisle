// convex/lib/contributions.ts
//
// The single contribution/award engine: points, contributionLog rows, daily
// streak, badge unlocks, and the cosmetics those badges unlock.
//
// This replaces the two divergent implementations that existed before — the
// unreachable write path in convex/achievements.ts and the reimplementation
// inlined in convex/scans.ts, which never unlocked cosmetics and only covered
// 7 of the badge slugs.
//
// Plain async functions only: nothing here is callable Convex API.

import type { MutationCtx } from "../_generated/server";
import type { Doc, Id } from "../_generated/dataModel";
import type { ResolvedOwner } from "./auth";

export type ContributionType = Doc<"contributionLog">["type"];

export const POINTS: Record<ContributionType, number> = {
  price_scan: 5,
  price_update: 5,
  new_product: 10,
  photo_evidence: 2,
  community_post: 3,
  helpful_vote: 1,
};

/**
 * Re-submitting the same product at the same store inside this window records
 * the observation but awards no points. Without it, deriving identity server-side
 * turns "scan the same shelf tag repeatedly" into an unbounded points farm.
 */
const DEDUPE_WINDOW_MS = 10 * 60 * 1000;

/** How many recent rows to scan when checking for a duplicate. */
const DEDUPE_LOOKBACK_ROWS = 50;

/** Bound on the observation scan backing the multi_store badge. */
const MULTI_STORE_SCAN_LIMIT = 500;

function todayKey(now: number): string {
  return new Date(now).toISOString().split("T")[0]!;
}

async function isDuplicateContribution(
  ctx: MutationCtx,
  userId: Id<"users">,
  referenceId: string | undefined,
  now: number
): Promise<boolean> {
  if (!referenceId) return false;

  // Matched across all types, not just the incoming one: the same shelf tag
  // logs "new_product" on first sight and "price_scan" after, and re-scanning
  // should not be paid for twice just because the type changed.
  const recent = await ctx.db
    .query("contributionLog")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .order("desc")
    .take(DEDUPE_LOOKBACK_ROWS);

  return recent.some(
    (row) => row.referenceId === referenceId && now - row.createdAt < DEDUPE_WINDOW_MS
  );
}

async function addPoints(
  ctx: MutationCtx,
  userId: Id<"users">,
  points: number,
  now: number,
  alsoCountContribution: boolean
): Promise<void> {
  const stats = await ctx.db
    .query("userStats")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .first();

  if (!stats) {
    await ctx.db.insert("userStats", {
      userId,
      communityPoints: points,
      contributionsCount: alsoCountContribution ? 1 : 0,
      streakDays: 0,
      updatedAt: now,
    });
    return;
  }

  await ctx.db.patch(stats._id, {
    communityPoints: stats.communityPoints + points,
    contributionsCount: stats.contributionsCount + (alsoCountContribution ? 1 : 0),
    updatedAt: now,
  });
}

async function updateDailyStreak(
  ctx: MutationCtx,
  userId: Id<"users">,
  now: number
): Promise<void> {
  const today = todayKey(now);

  const existing = await ctx.db
    .query("userStreaks")
    .withIndex("by_user_type", (q) => q.eq("userId", userId).eq("streakType", "daily_scan"))
    .first();

  if (!existing) {
    await ctx.db.insert("userStreaks", {
      userId,
      streakType: "daily_scan",
      currentStreak: 1,
      longestStreak: 1,
      lastActivityDate: today,
      updatedAt: now,
    });
    await patchStreakDays(ctx, userId, 1, now);
    await unlockCosmeticsForStreak(ctx, userId, 1, now);
    return;
  }

  if (existing.lastActivityDate === today) return;

  const yesterday = todayKey(now - 24 * 60 * 60 * 1000);
  const currentStreak =
    existing.lastActivityDate === yesterday ? existing.currentStreak + 1 : 1;

  await ctx.db.patch(existing._id, {
    currentStreak,
    longestStreak: Math.max(existing.longestStreak, currentStreak),
    lastActivityDate: today,
    updatedAt: now,
  });
  await patchStreakDays(ctx, userId, currentStreak, now);
  await unlockCosmeticsForStreak(ctx, userId, currentStreak, now);
}

async function patchStreakDays(
  ctx: MutationCtx,
  userId: Id<"users">,
  streakDays: number,
  now: number
): Promise<void> {
  const stats = await ctx.db
    .query("userStats")
    .withIndex("by_userId", (q) => q.eq("userId", userId))
    .first();
  if (stats) await ctx.db.patch(stats._id, { streakDays, updatedAt: now });
}

async function grantCosmetic(
  ctx: MutationCtx,
  userId: Id<"users">,
  cosmeticId: Id<"avatarCosmetics">,
  now: number
): Promise<void> {
  const existing = await ctx.db
    .query("userCosmetics")
    .withIndex("by_user_cosmetic", (q) =>
      q.eq("userId", userId).eq("cosmeticId", cosmeticId)
    )
    .first();

  if (existing) return;

  await ctx.db.insert("userCosmetics", {
    userId,
    cosmeticId,
    unlockedAt: now,
    equipped: false,
  });
}

async function unlockCosmeticsForBadge(
  ctx: MutationCtx,
  userId: Id<"users">,
  badgeSlug: string,
  now: number
): Promise<void> {
  const cosmetics = await ctx.db.query("avatarCosmetics").collect();

  for (const cosmetic of cosmetics) {
    if (cosmetic.unlockMethod === "badge" && cosmetic.unlockRequirement === badgeSlug) {
      await grantCosmetic(ctx, userId, cosmetic._id, now);
    }
  }
}

async function unlockCosmeticsForStreak(
  ctx: MutationCtx,
  userId: Id<"users">,
  streakDays: number,
  now: number
): Promise<void> {
  const cosmetics = await ctx.db.query("avatarCosmetics").collect();

  for (const cosmetic of cosmetics) {
    if (cosmetic.unlockMethod !== "streak" || !cosmetic.unlockRequirement) continue;

    const required = Number.parseInt(cosmetic.unlockRequirement, 10);
    if (Number.isFinite(required) && streakDays >= required) {
      await grantCosmetic(ctx, userId, cosmetic._id, now);
    }
  }
}

async function countDistinctStores(
  ctx: MutationCtx,
  ownerKey: string
): Promise<number> {
  const observations = await ctx.db
    .query("priceObservations")
    .withIndex("by_owner", (q) => q.eq("ownerKey", ownerKey))
    .take(MULTI_STORE_SCAN_LIMIT);

  return new Set(observations.map((o) => o.storeId)).size;
}

/**
 * Evaluate every badge condition and award the ones newly met, plus any
 * cosmetics those badges unlock.
 */
export async function checkAndAwardBadges(
  ctx: MutationCtx,
  userId: Id<"users">,
  ownerKey: string,
  now: number
): Promise<void> {
  const contributions = await ctx.db
    .query("contributionLog")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();

  const countOf = (...types: ContributionType[]) =>
    contributions.filter((c) => types.includes(c.type)).length;

  const priceContributions = countOf("price_scan", "price_update", "new_product");

  const streak = await ctx.db
    .query("userStreaks")
    .withIndex("by_user_type", (q) => q.eq("userId", userId).eq("streakType", "daily_scan"))
    .first();
  const currentStreak = streak?.currentStreak ?? 0;

  const allBadges = await ctx.db.query("badges").collect();
  const userBadges = await ctx.db
    .query("userBadges")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .collect();
  const unlockedBadgeIds = new Set(userBadges.map((ub) => ub.badgeId));

  const lockedSlugs = new Set(
    allBadges.filter((b) => !unlockedBadgeIds.has(b._id)).map((b) => b.slug)
  );
  if (lockedSlugs.size === 0) return;

  // Only pay for the distinct-store scan when multi_store is still locked.
  const distinctStores = lockedSlugs.has("multi_store")
    ? await countDistinctStores(ctx, ownerKey)
    : 0;

  const badgeConditions: Record<string, boolean> = {
    first_scan: priceContributions >= 1,
    price_pioneer: priceContributions >= 10,
    price_hunter: priceContributions >= 50,
    price_master: priceContributions >= 100,
    streak_starter: currentStreak >= 3,
    week_warrior: currentStreak >= 7,
    streak_champion: currentStreak >= 30,
    community_voice: countOf("community_post") >= 1,
    helpful_neighbor: countOf("helpful_vote") >= 10,
    multi_store: distinctStores >= 3,
    // early_adopter is intentionally absent: it needs a product-chosen cutoff
    // date, not a derived condition. Award it via a one-off backfill.
  };

  for (const badge of allBadges) {
    if (unlockedBadgeIds.has(badge._id)) continue;
    if (!badgeConditions[badge.slug]) continue;

    await ctx.db.insert("userBadges", {
      userId,
      badgeId: badge._id,
      unlockedAt: now,
      progress: undefined,
    });

    await addPoints(ctx, userId, badge.pointsAwarded, now, false);
    await unlockCosmeticsForBadge(ctx, userId, badge.slug, now);
  }
}

export type RecordContributionArgs = {
  type: ContributionType;
  /**
   * Stable identifier for the thing being credited (e.g. `${storeId}:${productId}`).
   * Drives duplicate suppression — omit it and every call is treated as distinct.
   */
  referenceId?: string;
  /** Adds a separate photo_evidence row and its bonus. */
  hasPhoto?: boolean;
};

/**
 * Credit a contribution to the resolved owner.
 *
 * Anonymous owners have no `users` row, so there is nothing to credit — the
 * caller's write still happens, it just earns no points. Points become
 * retroactive when the device's anon data is claimed on sign-in
 * (see baskets.claimAnonymousOwner).
 *
 * Returns the points awarded, so callers can surface it in the UI.
 */
export async function recordContribution(
  ctx: MutationCtx,
  owner: ResolvedOwner,
  { type, referenceId, hasPhoto = false }: RecordContributionArgs
): Promise<number> {
  if (!owner.userId) return 0;

  const userId = owner.userId;
  const now = Date.now();

  if (await isDuplicateContribution(ctx, userId, referenceId, now)) {
    return 0;
  }

  const basePoints = POINTS[type];
  const photoBonus = hasPhoto ? POINTS.photo_evidence : 0;

  // One log row per award, so sum(contributionLog.pointsEarned) always equals
  // the communityPoints delta. The previous code logged the base row with the
  // bonus already folded in, logged the bonus again as its own row, then added
  // the bonus a third time to communityPoints.
  await ctx.db.insert("contributionLog", {
    userId,
    type,
    referenceId,
    pointsEarned: basePoints,
    createdAt: now,
  });

  if (hasPhoto) {
    await ctx.db.insert("contributionLog", {
      userId,
      type: "photo_evidence",
      referenceId,
      pointsEarned: POINTS.photo_evidence,
      createdAt: now,
    });
  }

  await addPoints(ctx, userId, basePoints + photoBonus, now, true);
  await updateDailyStreak(ctx, userId, now);
  await checkAndAwardBadges(ctx, userId, owner.ownerKey, now);

  return basePoints + photoBonus;
}
