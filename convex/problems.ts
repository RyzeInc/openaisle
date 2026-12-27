/**
 * What went wrong for shoppers, and what they had to correct.
 *
 * Read it with `npm run problems`. Nothing here says who it happened to, and
 * long numbers and email addresses are blanked before anything is kept.
 */

import { internalMutation, internalQuery, mutation } from "./_generated/server";
import { v } from "convex/values";
import { tidyDetail, PROBLEM_KINDS } from "../lib/problemKinds";

/** Enough to see any problem. Stops a loop or a prankster from filling it up. */
const MAX_NEW_PER_DAY = 500;

export const report = mutation({
  args: {
    kind: v.string(),
    where: v.string(),
    detail: v.optional(v.string()),
    version: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (!(PROBLEM_KINDS as readonly string[]).includes(args.kind)) return null;
    const now = Date.now();
    const day = new Date(now).toISOString().slice(0, 10);
    const where = args.where.slice(0, 60);
    const detail = tidyDetail(args.detail);
    const same = await ctx.db
      .query("problems")
      .withIndex("by_day_kind", (q) => q.eq("day", day).eq("kind", args.kind).eq("where", where))
      .take(200);
    const before = same.find((p) => p.detail === detail);
    if (before) {
      await ctx.db.patch(before._id, { count: before.count + 1, lastAt: now });
      return null;
    }
    const today = await ctx.db.query("problems").withIndex("by_day_kind", (q) => q.eq("day", day)).take(MAX_NEW_PER_DAY);
    if (today.length >= MAX_NEW_PER_DAY) return null;
    await ctx.db.insert("problems", { kind: args.kind, where, detail, version: args.version?.slice(0, 40), count: 1, day, firstAt: now, lastAt: now });
    return null;
  },
});

/** Newest first, for `npm run problems`. */
export const recent = internalQuery({
  args: { days: v.optional(v.number()) },
  handler: async (ctx, { days }) => {
    const since = Date.now() - (days ?? 7) * 86_400_000;
    const found = await ctx.db.query("problems").withIndex("by_lastAt", (q) => q.gte("lastAt", since)).order("desc").take(1000);
    return found.map(({ kind, where, detail, count, version, firstAt, lastAt }) => ({ kind, where, detail, count, version, firstAt, lastAt }));
  },
});

/** Run daily by crons.ts. */
export const forgetOld = internalMutation({
  args: {},
  handler: async (ctx) => {
    const now = Date.now();
    const old = await ctx.db.query("problems").withIndex("by_lastAt", (q) => q.lt("lastAt", now - 120 * 86_400_000)).take(500);
    const spent = await ctx.db.query("usage").withIndex("by_resetsAt", (q) => q.lt("resetsAt", now)).take(2000);
    for (const row of [...old, ...spent]) await ctx.db.delete(row._id);
    return { problems: old.length, usage: spent.length };
  },
});
