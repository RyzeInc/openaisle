/**
 * convex/receiptTraining.ts
 *
 * Supervised dataset for our OWN receipt matcher.
 *
 * Every receipt line becomes a training row: the raw shorthand as printed,
 * the normalized key, what the model predicted, and — once the user reviews
 * it — the confirmed ground truth. This is the corpus we train on to replace
 * the LLM matcher entirely.
 *
 * Distinct from shorthandMemory: that table is the *live cache* used to answer
 * lookups now; this table is the *immutable training log* used to build a
 * model later. A row here is never overwritten.
 */

import { internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { v } from "convex/values";

/**
 * Record receipt lines (batch — one call per receipt, not per line).
 * Called right after parsing, before user review, so we capture the model's
 * unedited prediction.
 */
export const recordLines = mutation({
  args: {
    chainKey: v.string(),
    receiptScanId: v.optional(v.id("trainingScans")),
    lines: v.array(
      v.object({
        rawText: v.string(),
        normalized: v.string(),
        predictedName: v.optional(v.string()),
        predictedUpc: v.optional(v.string()),
        predictedConfidence: v.optional(v.number()),
        matchMethod: v.optional(v.string()),
        // What the shopper settled on.
        confirmedUpc: v.optional(v.string()),
        confirmedName: v.optional(v.string()),
        userCorrected: v.optional(v.boolean()),
        quantity: v.optional(v.number()),
        unitPrice: v.optional(v.number()),
        totalPrice: v.optional(v.number()),
      })
    ),
  },
  handler: async (ctx, { chainKey, receiptScanId, lines }) => {
    const now = Date.now();
    const ids = [];

    for (const line of lines) {
      if (!line.rawText || !line.normalized) continue;
      const id = await ctx.db.insert("receiptLineTraining", {
        receiptScanId,
        chainKey,
        rawText: line.rawText,
        normalized: line.normalized,
        predictedName: line.predictedName,
        predictedUpc: line.predictedUpc,
        predictedConfidence: line.predictedConfidence,
        matchMethod: line.matchMethod,
        confirmedUpc: line.confirmedUpc,
        confirmedName: line.confirmedName,
        userCorrected: line.userCorrected ?? false,
        quantity: line.quantity,
        unitPrice: line.unitPrice,
        totalPrice: line.totalPrice,
        timestamp: now,
        usedForTraining: false,
      });
      ids.push(id);
    }

    return { recorded: ids.length, ids };
  },
});

/**
 * Attach ground truth to a line after the user confirms or corrects it.
 * Upgrades the row from "prediction" to "labeled training example".
 */
export const confirmLine = internalMutation({
  args: {
    lineId: v.optional(v.id("receiptLineTraining")),
    // Fallback lookup when the client didn't retain the row id
    chainKey: v.optional(v.string()),
    normalized: v.optional(v.string()),

    confirmedUpc: v.string(),
    confirmedName: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    let row = args.lineId ? await ctx.db.get(args.lineId) : null;

    if (!row && args.chainKey && args.normalized) {
      const candidates = await ctx.db
        .query("receiptLineTraining")
        .withIndex("by_chain_normalized", (q) =>
          q.eq("chainKey", args.chainKey!).eq("normalized", args.normalized!)
        )
        .order("desc")
        .take(1);
      row = candidates[0] ?? null;
    }

    if (!row) return { ok: false, reason: "line not found" };

    const userCorrected =
      !!row.predictedUpc && row.predictedUpc !== args.confirmedUpc;

    await ctx.db.patch(row._id, {
      confirmedUpc: args.confirmedUpc,
      confirmedName: args.confirmedName,
      userCorrected,
    });

    return { ok: true, userCorrected };
  },
});

/**
 * Export labeled examples for training our own matcher.
 * Only rows with ground truth are returned.
 */
export const exportLabeled = internalQuery({
  args: {
    limit: v.optional(v.number()),
    includeUsed: v.optional(v.boolean()),
  },
  handler: async (ctx, { limit, includeUsed }) => {
    const rows = includeUsed
      ? await ctx.db.query("receiptLineTraining").order("desc").take(Math.min(limit ?? 1000, 5000))
      : await ctx.db
          .query("receiptLineTraining")
          .withIndex("by_usedForTraining", (q) => q.eq("usedForTraining", false))
          .order("desc")
          .take(Math.min(limit ?? 1000, 5000));

    return rows
      .filter((r) => !!r.confirmedUpc)
      .map((r) => ({
        // Model input
        input: {
          rawText: r.rawText,
          normalized: r.normalized,
          chainKey: r.chainKey,
          quantity: r.quantity,
          totalPrice: r.totalPrice,
        },
        // Ground truth
        target: {
          upc: r.confirmedUpc,
          name: r.confirmedName,
        },
        // Metadata for weighting: user-corrected rows are the most valuable
        // (they're exactly where the current system is wrong)
        meta: {
          userCorrected: r.userCorrected,
          predictedUpc: r.predictedUpc,
          predictedConfidence: r.predictedConfidence,
          matchMethod: r.matchMethod,
          timestamp: r.timestamp,
        },
      }));
  },
});

/**
 * Dataset health: how close are we to being able to train our own matcher?
 */
export const stats = query({
  args: {},
  handler: async (ctx) => {
    const rows = await ctx.db.query("receiptLineTraining").order("desc").take(5000);

    const labeled = rows.filter((r) => !!r.confirmedUpc);
    const corrected = labeled.filter((r) => r.userCorrected);
    const distinctShorthands = new Set(labeled.map((r) => `${r.chainKey}::${r.normalized}`));
    const distinctChains = new Set(rows.map((r) => r.chainKey));

    // Accuracy of the current matcher, measured on user-reviewed lines
    const reviewed = labeled.filter((r) => !!r.predictedUpc);
    const correct = reviewed.filter((r) => r.predictedUpc === r.confirmedUpc);

    const MATCHER_TRAINING_TARGET = 2000;

    return {
      totalLines: rows.length,
      labeledLines: labeled.length,
      correctedLines: corrected.length,
      distinctShorthands: distinctShorthands.size,
      distinctChains: distinctChains.size,
      currentMatcherAccuracy: reviewed.length > 0 ? correct.length / reviewed.length : null,
      reviewedCount: reviewed.length,
      trainingTarget: MATCHER_TRAINING_TARGET,
      readyToTrain: labeled.length >= MATCHER_TRAINING_TARGET,
      progressPct: Math.min(100, Math.round((labeled.length / MATCHER_TRAINING_TARGET) * 100)),
    };
  },
});

/** Mark exported rows as consumed by a training run. */
export const markUsed = internalMutation({
  args: { ids: v.array(v.id("receiptLineTraining")) },
  handler: async (ctx, { ids }) => {
    for (const id of ids) {
      await ctx.db.patch(id, { usedForTraining: true });
    }
    return { marked: ids.length };
  },
});
