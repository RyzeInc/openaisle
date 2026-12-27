/**
 * How much one person, and everyone together, can use the paid reader in a
 * stretch of time. The amounts are in lib/readerLimits.ts.
 */

import { mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Counts one use against every window given, unless one is already full.
 *
 * Set READER_LIMIT_KEY to the same value here and on the website, and only the
 * website can count. Without it a stranger could use up the day's allowance,
 * which stops the reader but never costs more than the allowance.
 */
export const take = mutation({
  args: {
    windows: v.array(v.object({ key: v.string(), limit: v.number(), seconds: v.number() })),
    serverKey: v.optional(v.string()),
  },
  handler: async (ctx, { windows, serverKey }) => {
    const expected = process.env.READER_LIMIT_KEY;
    if (expected && serverKey !== expected) throw new Error("Not authorized");
    const now = Date.now();
    const counted = [];
    for (const w of windows.slice(0, 6)) {
      const row = await ctx.db.query("usage").withIndex("by_key", (q) => q.eq("key", w.key.slice(0, 120))).first();
      const count = row && row.resetsAt > now ? row.count : 0;
      if (count >= w.limit) return { ok: false as const, key: w.key, retryAfter: Math.ceil((row!.resetsAt - now) / 1000) };
      counted.push({ w, row, count });
    }
    for (const { w, row, count } of counted) {
      if (row && count) await ctx.db.patch(row._id, { count: count + 1 });
      else if (row) await ctx.db.patch(row._id, { count: 1, resetsAt: now + w.seconds * 1000 });
      else await ctx.db.insert("usage", { key: w.key.slice(0, 120), count: 1, resetsAt: now + w.seconds * 1000 });
    }
    return { ok: true as const };
  },
});
