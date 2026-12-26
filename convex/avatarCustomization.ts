import { DEFAULT_BEAN_AVATAR, isValidAvatar, normalizeBeanLook, savedBackground } from "../lib/beanAvatar";
import { internalMutation, mutation, query, type QueryCtx } from "./_generated/server";
import { beanAvatarFields, findLoadout, loadAvatar, readLoadout } from "./lib/avatars";

async function currentUser(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;
  return ctx.db
    .query("users")
    .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", identity.subject))
    .first();
}

export const getMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await currentUser(ctx);
    return user ? loadAvatar(ctx, user._id) : DEFAULT_BEAN_AVATAR;
  },
});

export const setMine = mutation({
  args: beanAvatarFields,
  handler: async (ctx, args) => {
    const user = await currentUser(ctx);
    if (!user) throw new Error("Not authenticated");
    const avatar = { look: normalizeBeanLook(args.look), background: savedBackground(args) };
    if (!isValidAvatar(avatar)) throw new Error("That avatar uses an item that doesn't exist");

    const loadout = {
      userId: user._id,
      schemaVersion: 2 as const,
      ...avatar,
      updatedAt: Date.now(),
    };
    const existing = await findLoadout(ctx, user._id);
    if (existing) await ctx.db.replace(existing._id, loadout);
    else await ctx.db.insert("avatarLoadouts", loadout);
  },
});

/**
 * Rewrites avatars saved in the retired format. Reads already convert them, so
 * this only matters for dropping the old format from the schema. Safe to rerun:
 *   npx convex run avatarCustomization:migrateLegacy
 */
export const migrateLegacy = internalMutation({
  args: {},
  handler: async (ctx) => {
    let migrated = 0;
    for (const loadout of await ctx.db.query("avatarLoadouts").collect()) {
      if (loadout.schemaVersion !== 1) continue;
      await ctx.db.replace(loadout._id, {
        userId: loadout.userId,
        schemaVersion: 2,
        ...readLoadout(loadout),
        updatedAt: loadout.updatedAt,
      });
      migrated++;
    }
    return { migrated };
  },
});
