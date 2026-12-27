/**
 * convex/shorthandMemory.ts
 *
 * THE RECEIPT LEARNING LOOP.
 *
 * Every time a user confirms that a receipt line maps to a product, we write
 * that mapping here. The next time anyone scans that shorthand at that chain,
 * we answer instantly — no LLM, no OFF search, no network round trip beyond
 * our own DB.
 *
 * This is real learning with zero model training: the system's accuracy and
 * speed both improve monotonically with use. It is also the seed corpus for
 * training our own matcher later (see receiptLineTraining).
 *
 * Resolution order (implemented in `lookup`):
 *   1. Chain-scoped exact key      — highest precision
 *   2. Global exact key            — cross-chain knowledge
 *   3. (caller falls back to OFF search / LLM)
 */

import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { normalizeShorthand, toChainKey } from "../lib/receipt/shorthandNormalizer";

export const GLOBAL_CHAIN_KEY = "__global__";

/**
 * Sources that were never verified by a human. A bulk-imported or
 * LLM-guessed mapping is a useful *suggestion*, but it must never present
 * itself with the same authority as something a user actually confirmed —
 * otherwise one bad seed silently propagates to every future receipt.
 */
const UNVERIFIED_SOURCES = new Set(["bulk_import", "llm_match", "seed"]);

/** Confidence a memory hit earns, based on how often it has been confirmed. */
function memoryConfidence(
  confirmCount: number,
  rejectCount: number,
  chainScoped: boolean,
  source?: string
): { score: number; level: "high" | "medium" | "low" } {
  const net = confirmCount - rejectCount * 2; // rejections count double
  let score = 0;
  if (net >= 3) score = 0.97;
  else if (net === 2) score = 0.92;
  else if (net === 1) score = 0.85;
  else if (net === 0) score = 0.6;
  else score = 0.3;

  // A global (cross-chain) memory is less certain than a chain-scoped one
  if (!chainScoped) score -= 0.1;

  // Never let an unverified seed reach "high" on its own — it should surface
  // as a suggestion the user confirms, and confirmation is what promotes it.
  if (source && UNVERIFIED_SOURCES.has(source)) {
    score = Math.min(score, 0.75);
  }

  const level = score >= 0.85 ? "high" : score >= 0.5 ? "medium" : "low";
  return { score, level };
}

/**
 * Look up a normalized shorthand. Returns the best known mapping, or null.
 *
 * This is the hot path on every receipt line — it must stay a pure indexed
 * read with no scans.
 */
export const lookup = query({
  args: {
    normalized: v.string(),
    chainKey: v.optional(v.string()),
  },
  handler: async (ctx, { normalized, chainKey }) => {
    if (!normalized) return null;

    // 1. Chain-scoped exact match
    if (chainKey && chainKey !== GLOBAL_CHAIN_KEY) {
      const scoped = await ctx.db
        .query("shorthandMemory")
        .withIndex("by_chain_normalized", (q) =>
          q.eq("chainKey", chainKey).eq("normalized", normalized)
        )
        .unique();

      if (scoped && scoped.confirmCount > scoped.rejectCount) {
        const { score, level } = memoryConfidence(scoped.confirmCount, scoped.rejectCount, true, scoped.source);
        return {
          upc: scoped.upc,
          productId: scoped.productId,
          displayName: scoped.displayName,
          confidenceScore: score,
          confidenceLevel: level,
          confirmCount: scoped.confirmCount,
          scope: "chain" as const,
          memoryId: scoped._id,
        };
      }
    }

    // 2. Global exact match
    const global = await ctx.db
      .query("shorthandMemory")
      .withIndex("by_chain_normalized", (q) =>
        q.eq("chainKey", GLOBAL_CHAIN_KEY).eq("normalized", normalized)
      )
      .unique();

    if (global && global.confirmCount > global.rejectCount) {
      const { score, level } = memoryConfidence(global.confirmCount, global.rejectCount, false, global.source);
      return {
        upc: global.upc,
        productId: global.productId,
        displayName: global.displayName,
        confidenceScore: score,
        confidenceLevel: level,
        confirmCount: global.confirmCount,
        scope: "global" as const,
        memoryId: global._id,
      };
    }

    return null;
  },
});

/**
 * Batch lookup — resolve a whole receipt's lines in a single round trip.
 * A 40-item receipt becomes ONE query instead of 40.
 */
export const lookupBatch = query({
  args: {
    normalized: v.array(v.string()),
    chainKey: v.optional(v.string()),
  },
  handler: async (ctx, { normalized, chainKey }) => {
    const results: Record<string, {
      upc: string;
      displayName?: string;
      confidenceScore: number;
      confidenceLevel: "high" | "medium" | "low";
      confirmCount: number;
      scope: "chain" | "global";
    }> = {};

    // De-duplicate keys — receipts repeat items
    const unique = Array.from(new Set(normalized.filter(Boolean)));

    for (const key of unique) {
      let hit = null;

      if (chainKey && chainKey !== GLOBAL_CHAIN_KEY) {
        const scoped = await ctx.db
          .query("shorthandMemory")
          .withIndex("by_chain_normalized", (q) =>
            q.eq("chainKey", chainKey).eq("normalized", key)
          )
          .unique();
        if (scoped && scoped.confirmCount > scoped.rejectCount) {
          const { score, level } = memoryConfidence(scoped.confirmCount, scoped.rejectCount, true, scoped.source);
          hit = {
            upc: scoped.upc,
            displayName: scoped.displayName,
            confidenceScore: score,
            confidenceLevel: level,
            confirmCount: scoped.confirmCount,
            scope: "chain" as const,
          };
        }
      }

      if (!hit) {
        const global = await ctx.db
          .query("shorthandMemory")
          .withIndex("by_chain_normalized", (q) =>
            q.eq("chainKey", GLOBAL_CHAIN_KEY).eq("normalized", key)
          )
          .unique();
        if (global && global.confirmCount > global.rejectCount) {
          const { score, level } = memoryConfidence(global.confirmCount, global.rejectCount, false, global.source);
          hit = {
            upc: global.upc,
            displayName: global.displayName,
            confidenceScore: score,
            confidenceLevel: level,
            confirmCount: global.confirmCount,
            scope: "global" as const,
          };
        }
      }

      if (hit) results[key] = hit;
    }

    return results;
  },
});

/**
 * Record a confirmed mapping. THE write side of the learning loop.
 *
 * Called when a user accepts (or corrects to) a product for a receipt line.
 * Writes both a chain-scoped memory and reinforces the global one.
 */
export const recordConfirmation = mutation({
  args: {
    normalized: v.string(),
    rawText: v.string(),
    upc: v.string(),
    chainKey: v.optional(v.string()),
    productId: v.optional(v.id("products")),
    displayName: v.optional(v.string()),
    source: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    if (!args.normalized || !args.upc) {
      return { ok: false, reason: "missing normalized or upc" };
    }

    const now = Date.now();
    const source = args.source ?? "user_confirmed";
    const chainKey = args.chainKey || GLOBAL_CHAIN_KEY;

    // Upsert one scope; returns whether it was created
    const upsert = async (scope: string) => {
      const existing = await ctx.db
        .query("shorthandMemory")
        .withIndex("by_chain_normalized", (q) =>
          q.eq("chainKey", scope).eq("normalized", args.normalized)
        )
        .unique();

      if (!existing) {
        await ctx.db.insert("shorthandMemory", {
          chainKey: scope,
          normalized: args.normalized,
          upc: args.upc,
          productId: args.productId,
          displayName: args.displayName,
          rawExamples: [args.rawText].filter(Boolean).slice(0, 1),
          confirmCount: 1,
          rejectCount: 0,
          source,
          firstSeenAt: now,
          lastSeenAt: now,
          lastConfirmedAt: now,
        });
        return "created";
      }

      if (existing.upc === args.upc) {
        // Reinforce
        const examples = existing.rawExamples.includes(args.rawText)
          ? existing.rawExamples
          : [...existing.rawExamples, args.rawText].slice(-5); // keep last 5
        await ctx.db.patch(existing._id, {
          confirmCount: existing.confirmCount + 1,
          rawExamples: examples,
          lastSeenAt: now,
          lastConfirmedAt: now,
          productId: args.productId ?? existing.productId,
          displayName: args.displayName ?? existing.displayName,
          // A human agreeing PROMOTES an unverified seed to a trusted mapping.
          // Without this, bulk-imported guesses would stay capped at "medium"
          // forever no matter how many users confirmed them.
          source: UNVERIFIED_SOURCES.has(existing.source) && !UNVERIFIED_SOURCES.has(source)
            ? source
            : existing.source,
        });
        return "reinforced";
      }

      // Conflict: this shorthand previously mapped elsewhere.
      // Someone who saw our match and changed it knows better than we do.
      // Otherwise penalize the old mapping, and flip it once the new one wins.
      const newReject = existing.rejectCount + 1;
      if (source === "user_corrected" || newReject >= existing.confirmCount) {
        await ctx.db.patch(existing._id, {
          upc: args.upc,
          productId: args.productId,
          displayName: args.displayName,
          confirmCount: 1,
          rejectCount: 0,
          rawExamples: [args.rawText].filter(Boolean),
          source,
          lastSeenAt: now,
          lastConfirmedAt: now,
        });
        return "remapped";
      }

      await ctx.db.patch(existing._id, { rejectCount: newReject, lastSeenAt: now });
      return "conflict";
    };

    const chainResult = chainKey !== GLOBAL_CHAIN_KEY ? await upsert(chainKey) : null;
    const globalResult = await upsert(GLOBAL_CHAIN_KEY);

    return { ok: true, chainResult, globalResult };
  },
});

/**
 * Record a rejection — the user replaced our suggestion with a different
 * product. Weakens the bad mapping so it stops being served.
 */
export const recordRejection = mutation({
  args: {
    normalized: v.string(),
    chainKey: v.optional(v.string()),
    rejectedUpc: v.optional(v.string()),
  },
  handler: async (ctx, { normalized, chainKey, rejectedUpc }) => {
    const scopes = [chainKey || GLOBAL_CHAIN_KEY, GLOBAL_CHAIN_KEY];
    let weakened = 0;

    for (const scope of Array.from(new Set(scopes))) {
      const existing = await ctx.db
        .query("shorthandMemory")
        .withIndex("by_chain_normalized", (q) =>
          q.eq("chainKey", scope).eq("normalized", normalized)
        )
        .unique();

      if (!existing) continue;
      if (rejectedUpc && existing.upc !== rejectedUpc) continue;

      await ctx.db.patch(existing._id, {
        rejectCount: existing.rejectCount + 1,
        lastSeenAt: Date.now(),
      });
      weakened++;
    }

    return { ok: true, weakened };
  },
});

/**
 * How much has the system learned? Powers the admin dashboard so the team can
 * watch the knowledge base grow.
 */
export const stats = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("shorthandMemory").collect();

    const chainScoped = all.filter((m) => m.chainKey !== GLOBAL_CHAIN_KEY);
    const global = all.filter((m) => m.chainKey === GLOBAL_CHAIN_KEY);
    const trusted = all.filter((m) => m.confirmCount - m.rejectCount * 2 >= 2);
    const chains = new Set(chainScoped.map((m) => m.chainKey));

    const totalConfirms = all.reduce((sum, m) => sum + m.confirmCount, 0);

    return {
      totalMappings: all.length,
      chainScoped: chainScoped.length,
      globalMappings: global.length,
      trustedMappings: trusted.length,
      distinctChains: chains.size,
      totalConfirmations: totalConfirms,
      // Every confirmation after the first for a key is a lookup we no longer
      // need to pay an LLM/OFF round trip for.
      estimatedLookupsSaved: Math.max(0, totalConfirms - all.length),
    };
  },
});

/**
 * Inspect learned mappings (admin/debug). Newest first.
 */
export const list = query({
  args: {
    chainKey: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, { chainKey, limit }) => {
    const rows = await ctx.db
      .query("shorthandMemory")
      .withIndex("by_lastSeenAt")
      .order("desc")
      .take(Math.min(limit ?? 100, 500));

    const filtered = chainKey ? rows.filter((r) => r.chainKey === chainKey) : rows;

    return filtered.map((r) => ({
      id: r._id,
      chainKey: r.chainKey,
      normalized: r.normalized,
      upc: r.upc,
      displayName: r.displayName,
      confirmCount: r.confirmCount,
      rejectCount: r.rejectCount,
      rawExamples: r.rawExamples,
      source: r.source,
      lastSeenAt: r.lastSeenAt,
    }));
  },
});

/**
 * Files every remembered line under the key it would get today: with its size
 * and details, and the chain spelled one way. Safe to run again. Run by
 * scripts/after-deploy.sh.
 */
export const refile = internalMutation({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("shorthandMemory").collect();
    let moved = 0;
    for (const row of rows) {
      const chainKey = row.chainKey === GLOBAL_CHAIN_KEY ? GLOBAL_CHAIN_KEY : toChainKey(row.chainKey);
      const keys = [...new Set(row.rawExamples.map((raw) => normalizeShorthand(raw).key).filter(Boolean))];
      if (!keys.length || (keys.length === 1 && keys[0] === row.normalized && chainKey === row.chainKey)) continue;
      const { _id, _creationTime, ...rest } = row;
      for (const normalized of keys) {
        const there = await ctx.db
          .query("shorthandMemory")
          .withIndex("by_chain_normalized", (q) => q.eq("chainKey", chainKey).eq("normalized", normalized))
          .first();
        if (there && there._id !== _id) continue;
        await ctx.db.insert("shorthandMemory", {
          ...rest,
          chainKey,
          normalized,
          rawExamples: row.rawExamples.filter((raw) => normalizeShorthand(raw).key === normalized),
        });
      }
      await ctx.db.delete(_id);
      moved++;
    }
    return { rows: rows.length, moved };
  },
});
