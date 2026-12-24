import { v } from "convex/values";

import {
  AVATAR_SCHEMA_VERSION,
  DEFAULT_AVATAR_COLORS,
  DEFAULT_AVATAR_CUSTOMIZATION,
  DEFAULT_AVATAR_PARTS,
  isHexColor,
  type AvatarColorSlot,
  type AvatarEquipmentSlot,
} from "../lib/avatarCustomization";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";

const equipmentSlotValidator = v.union(
  v.literal("background"),
  v.literal("bottom"),
  v.literal("top"),
  v.literal("hair"),
  v.literal("face"),
  v.literal("eyes"),
  v.literal("hat"),
  v.literal("left_hand"),
  v.literal("right_hand"),
);

const colorSlotValidator = v.union(
  v.literal("body"),
  v.literal("eyes"),
  v.literal("hair"),
  v.literal("facial_hair"),
  v.literal("pants_primary"),
  v.literal("shirt_primary"),
  v.literal("shirt_secondary"),
  v.literal("shoes"),
);

type AvatarLoadoutDoc = Doc<"avatarLoadouts">;
type AvatarCtx = QueryCtx | MutationCtx;

async function requireUserId(ctx: AvatarCtx): Promise<Id<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) throw new Error("Not authenticated");

  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
    .first();
  if (!user) throw new Error("User not found");
  return user._id;
}

async function findLoadout(ctx: AvatarCtx, userId: Id<"users">) {
  return ctx.db
    .query("avatarLoadouts")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

function publicLoadout(loadout: AvatarLoadoutDoc | null) {
  if (!loadout) return DEFAULT_AVATAR_CUSTOMIZATION;
  return {
    schemaVersion: AVATAR_SCHEMA_VERSION,
    parts: loadout.parts,
    colors: loadout.colors,
  };
}

async function ensureLoadout(ctx: MutationCtx, userId: Id<"users">) {
  const existing = await findLoadout(ctx, userId);
  if (existing) return existing;

  const id = await ctx.db.insert("avatarLoadouts", {
    userId,
    schemaVersion: AVATAR_SCHEMA_VERSION,
    parts: { ...DEFAULT_AVATAR_PARTS },
    colors: { ...DEFAULT_AVATAR_COLORS },
    updatedAt: Date.now(),
  });
  const created = await ctx.db.get(id);
  if (!created) throw new Error("Could not create avatar loadout");
  return created;
}

export const getMine = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return DEFAULT_AVATAR_CUSTOMIZATION;

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
      .first();
    if (!user) return DEFAULT_AVATAR_CUSTOMIZATION;
    return publicLoadout(await findLoadout(ctx, user._id));
  },
});

export const setPart = mutation({
  args: {
    slot: equipmentSlotValidator,
    slug: v.string(),
  },
  handler: async (ctx, { slot, slug }) => {
    const userId = await requireUserId(ctx);
    const cosmetic = await ctx.db
      .query("avatarCosmetics")
      .withIndex("by_slug", (q) => q.eq("slug", slug))
      .unique();

    if (!cosmetic || cosmetic.type !== slot) {
      throw new Error(`Avatar item ${slug} is not available for ${slot}`);
    }

    if (cosmetic.unlockMethod !== "default") {
      const ownership = await ctx.db
        .query("userCosmetics")
        .withIndex("by_user_cosmetic", (q) =>
          q.eq("userId", userId).eq("cosmeticId", cosmetic._id),
        )
        .first();
      if (!ownership) throw new Error("Avatar item not unlocked");
    }

    const loadout = await ensureLoadout(ctx, userId);
    const parts = { ...loadout.parts, [slot]: slug } as AvatarLoadoutDoc["parts"];
    await ctx.db.patch(loadout._id, {
      schemaVersion: AVATAR_SCHEMA_VERSION,
      parts,
      updatedAt: Date.now(),
    });
    return { ...publicLoadout(loadout), parts };
  },
});

export const setColor = mutation({
  args: {
    slot: colorSlotValidator,
    value: v.string(),
  },
  handler: async (ctx, { slot, value }) => {
    const normalized = value.toUpperCase();
    if (!isHexColor(normalized)) {
      throw new Error("Avatar colors must use six-digit hex format");
    }

    const userId = await requireUserId(ctx);
    const loadout = await ensureLoadout(ctx, userId);
    const colors = { ...loadout.colors, [slot]: normalized } as AvatarLoadoutDoc["colors"];
    await ctx.db.patch(loadout._id, {
      schemaVersion: AVATAR_SCHEMA_VERSION,
      colors,
      updatedAt: Date.now(),
    });
    return { ...publicLoadout(loadout), colors };
  },
});

export const resetMine = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await requireUserId(ctx);
    const loadout = await findLoadout(ctx, userId);
    const replacement = {
      schemaVersion: AVATAR_SCHEMA_VERSION,
      parts: { ...DEFAULT_AVATAR_PARTS },
      colors: { ...DEFAULT_AVATAR_COLORS },
      updatedAt: Date.now(),
    };

    if (loadout) {
      await ctx.db.patch(loadout._id, replacement);
    } else {
      await ctx.db.insert("avatarLoadouts", { userId, ...replacement });
    }
    return DEFAULT_AVATAR_CUSTOMIZATION;
  },
});

export type { AvatarColorSlot, AvatarEquipmentSlot };
