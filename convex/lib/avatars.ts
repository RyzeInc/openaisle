import { v } from "convex/values";

import {
  DEFAULT_BEAN_AVATAR,
  fromLegacyAvatar,
  type BeanAvatarData,
} from "../../lib/beanAvatar";
import type { Doc, Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";

/** The saved avatar, as stored in avatarLoadouts and sent by the studio. */
export const beanAvatarFields = {
  look: v.object({
    top: v.number(),
    bottom: v.number(),
    hair: v.number(),
    face: v.number(),
    eyes: v.number(),
    body: v.number(),
    beard: v.number(),
    mouth: v.number(),
    hat: v.number(),
    right: v.number(),
    left: v.number(),
    shoes: v.number(),
    glasses: v.number(),
    dyes: v.object({
      top: v.number(),
      bottom: v.number(),
      hair: v.number(),
      beard: v.number(),
      hat: v.number(),
      shoes: v.number(),
      glasses: v.number(),
    }),
  }),
  frame: v.boolean(),
};

export function readLoadout(loadout: Doc<"avatarLoadouts"> | null): BeanAvatarData {
  if (!loadout) return DEFAULT_BEAN_AVATAR;
  if (loadout.schemaVersion === 1) return fromLegacyAvatar(loadout);
  return { look: loadout.look, frame: loadout.frame };
}

export function findLoadout(ctx: QueryCtx, userId: Id<"users">) {
  return ctx.db
    .query("avatarLoadouts")
    .withIndex("by_user", (q) => q.eq("userId", userId))
    .unique();
}

export async function loadAvatar(ctx: QueryCtx, userId: Id<"users">) {
  return readLoadout(await findLoadout(ctx, userId));
}
