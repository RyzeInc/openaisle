// convex/users.ts
import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

// IMPORTANT: match your actual filename:
// - if your file is convex/usernames.ts use "./usernames"
// - if your file is convex/username.ts use "./username"
import { makeScreenName, isReservedScreenName } from "./usernames";

const SCREENNAME_COOLDOWN_MS = 14 * 24 * 60 * 60 * 1000; // 14 days
const MAX_SCREENNAME_CHANGES = 5;

async function getViewerClerkId(ctx: any): Promise<string> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Not authenticated");
  return identity.subject;
}

async function getOrCreateUserDoc(ctx: any, clerkUserId: string) {
  const existing = await ctx.db
    .query("users")
    .withIndex("by_clerkUserId", (q: any) => q.eq("clerkUserId", clerkUserId))
    .first();

  if (existing) return existing;

  const _id = await ctx.db.insert("users", {
    clerkUserId,
    phoneHash: undefined,
    createdAt: Date.now(),
    status: "active",
  });
  return await ctx.db.get(_id);
}

async function isNameTaken(ctx: any, screenName: string): Promise<boolean> {
  const hit = await ctx.db
    .query("profiles")
    .withIndex("by_screenName", (q: any) => q.eq("screenName", screenName))
    .first();
  return !!hit;
}

async function getOrCreateProfileDoc(ctx: any, userId: any, seed: string) {
  const existing = await ctx.db
    .query("profiles")
    .withIndex("by_userId", (q: any) => q.eq("userId", userId))
    .first();
  if (existing) return existing;

  let variant = 0;
  let name = makeScreenName(seed, variant);
  while (isReservedScreenName(name) || (await isNameTaken(ctx, name))) {
    variant += 1;
    name = makeScreenName(seed, variant);
    if (variant > 200) break;
  }

  const _id = await ctx.db.insert("profiles", {
    userId,
    screenName: name,
    avatarId: "default",
    bio: "",
    screenNameChangedAt: undefined,
    screenNameChangeCount: 0,
  });
  return await ctx.db.get(_id);
}

async function getOrCreateStatsDoc(ctx: any, userId: any) {
  const existing = await ctx.db
    .query("userStats")
    .withIndex("by_userId", (q: any) => q.eq("userId", userId))
    .first();
  if (existing) return existing;

  const _id = await ctx.db.insert("userStats", {
    userId,
    communityPoints: 0,
    contributionsCount: 0,
    streakDays: 0,
    updatedAt: Date.now(),
  });
  return await ctx.db.get(_id);
}

export const ensureMyUser = mutation({
  args: {},
  handler: async (ctx) => {
    const clerkUserId = await getViewerClerkId(ctx);
    const user = await getOrCreateUserDoc(ctx, clerkUserId);
    const profile = await getOrCreateProfileDoc(ctx, user._id, clerkUserId);
    const stats = await getOrCreateStatsDoc(ctx, user._id);
    return { user, profile, stats };
  },
});

export const getMyProfile = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;
    const clerkUserId = identity.subject;

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkUserId", (q: any) => q.eq("clerkUserId", clerkUserId))
      .first();
    if (!user) return null;

    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_userId", (q: any) => q.eq("userId", user._id))
      .first();

    const stats = await ctx.db
      .query("userStats")
      .withIndex("by_userId", (q: any) => q.eq("userId", user._id))
      .first();

    return { user, profile, stats };
  },
});

export const suggestScreenNames = mutation({
  args: { count: v.optional(v.number()), variantStart: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const clerkUserId = await getViewerClerkId(ctx);

    const count = Math.max(1, Math.min(args.count ?? 6, 12));
    const start = args.variantStart ?? Math.floor(Math.random() * 5000);

    const out: string[] = [];
    let vTry = start;

    while (out.length < count && vTry < start + 400) {
      const candidate = makeScreenName(clerkUserId, vTry);
      vTry += 1;
      if (isReservedScreenName(candidate)) continue;
      if (out.includes(candidate)) continue;
      if (await isNameTaken(ctx, candidate)) continue;
      out.push(candidate);
    }

    return { suggestions: out, nextVariantStart: vTry };
  },
});

export const setMyScreenName = mutation({
  args: { screenName: v.string() },
  handler: async (ctx, { screenName }) => {
    const clerkUserId = await getViewerClerkId(ctx);
    const user = await getOrCreateUserDoc(ctx, clerkUserId);
    const profile = await getOrCreateProfileDoc(ctx, user._id, clerkUserId);

    const next = screenName.trim().replace(/\s+/g, " ");
    if (next.length < 3 || next.length > 32) throw new Error("Screen name must be 3–32 chars.");
    if (isReservedScreenName(next)) throw new Error("That screen name isn't allowed.");
    if (next === profile.screenName) return { ok: true };
    if (await isNameTaken(ctx, next)) throw new Error("That screen name is taken.");

    const now = Date.now();
    const last = profile.screenNameChangedAt ?? 0;

    if (profile.screenNameChangeCount >= MAX_SCREENNAME_CHANGES) {
      throw new Error("You've changed your screen name too many times.");
    }
    if (last && now - last < SCREENNAME_COOLDOWN_MS) {
      const daysLeft = Math.ceil((SCREENNAME_COOLDOWN_MS - (now - last)) / (24 * 60 * 60 * 1000));
      throw new Error(`You can change your screen name again in ${daysLeft} day(s).`);
    }

    await ctx.db.patch(profile._id, {
      screenName: next,
      screenNameChangedAt: now,
      screenNameChangeCount: profile.screenNameChangeCount + 1,
    });

    return { ok: true };
  },
});
