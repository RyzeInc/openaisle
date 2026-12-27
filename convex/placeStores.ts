/**
 * Puts stores added from receipts on the map, so the app can tell when someone
 * is in one. Whatever isn't found is tried again by crons.ts.
 */

import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import type { ActionCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { findStorePlace, PAUSE_MS } from "../lib/placeStore";

const MAX_TRIES = 5;

const needsPlace = (s: Doc<"stores">) => s.kind === "location" && !s.hidden && s.lat === undefined && !!s.address && (s.placeTries ?? 0) < MAX_TRIES;

export const get = internalQuery({
  args: { storeId: v.id("stores") },
  handler: async (ctx, { storeId }) => {
    const store = await ctx.db.get(storeId);
    if (!store || !needsPlace(store)) return null;
    const chain = await ctx.db.get(store.chainId);
    return { chain: chain?.name ?? store.name, street: store.address!, city: store.city, state: store.state, zipCode: store.zipCode };
  },
});

export const unplaced = internalQuery({
  args: {},
  handler: async (ctx) => {
    const stores = await ctx.db.query("stores").withIndex("by_kind", (q) => q.eq("kind", "location")).collect();
    return stores.filter(needsPlace).map((s) => s._id);
  },
});

export const placed = internalMutation({
  args: { storeId: v.id("stores"), place: v.union(v.null(), v.object({ lat: v.number(), lng: v.number() })) },
  handler: async (ctx, { storeId, place }) => {
    const store = await ctx.db.get(storeId);
    if (!store || store.lat !== undefined) return; // Someone placed it by hand meanwhile.
    await ctx.db.patch(storeId, place ?? { placeTries: (store.placeTries ?? 0) + 1 });
  },
});

async function placeOne(ctx: ActionCtx, storeId: Id<"stores">): Promise<void> {
  const store = await ctx.runQuery(internal.placeStores.get, { storeId });
  if (!store) return;
  let place: Awaited<ReturnType<typeof findStorePlace>> = null;
  try {
    // The address is saved as "street, city, state zip".
    place = await findStorePlace({ ...store, street: store.street.split(store.city ? `, ${store.city}` : ",")[0] });
    if (!place) console.warn("[Places] nobody lists", store.chain, store.street);
  } catch (err) {
    console.warn("[Places] couldn't look up", store.chain, store.street, String(err)); // Tried again tomorrow.
  }
  await ctx.runMutation(internal.placeStores.placed, { storeId, place });
}

export const place = internalAction({
  args: { storeId: v.id("stores") },
  handler: async (ctx, { storeId }) => placeOne(ctx, storeId),
});

export const finishPlacing = internalAction({
  args: {},
  handler: async (ctx) => {
    const storeIds: Id<"stores">[] = await ctx.runQuery(internal.placeStores.unplaced, {});
    for (const storeId of storeIds) {
      await placeOne(ctx, storeId);
      await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
    }
  },
});
