/**
 * convex/datasetExport.ts
 *
 * Turns collected scans into a TRAINING CORPUS for our own vision model.
 *
 * This is the bridge from "we rent a vision model" to "we own one":
 *
 *   Phase A (now)   Teacher model labels every scan  → rows accumulate here
 *   Phase B (next)  Export this corpus → fine-tune a small student model
 *   Phase C (goal)  Ship the student as ONNX, run on-device, drop the API
 *
 * The export format is deliberately plain (image + JSON label) so it can feed
 * either a PaddleOCR-style det/rec fine-tune or a small VLM fine-tune without
 * reshaping.
 */

import { query } from "./_generated/server";
import { v } from "convex/values";
import { requireAdmin } from "./lib/auth";

/** How many gold labels we want before a first fine-tune is worthwhile. */
export const SHELF_TAG_TRAINING_TARGET = 1500;

/**
 * Export (image → structured label) pairs.
 *
 * `correctedLabelJson` wins over `labelJson` when present: a user-verified
 * label is ground truth, a model prediction is only a weak label.
 */
export const exportShelfTagDataset = query({
  args: {
    limit: v.optional(v.number()),
    /** Only rows a human verified. Highest quality, lower volume. */
    goldOnly: v.optional(v.boolean()),
    includeUsed: v.optional(v.boolean()),
    /** Omit base64 payloads — useful for inspecting label quality cheaply. */
    labelsOnly: v.optional(v.boolean()),
  },
  handler: async (ctx, { limit, goldOnly, includeUsed, labelsOnly }) => {
    await requireAdmin(ctx);
    const max = Math.min(limit ?? 500, 2000);

    const rows = includeUsed
      ? await ctx.db.query("trainingScans").withIndex("by_timestamp").order("desc").take(max)
      : await ctx.db
          .query("trainingScans")
          .withIndex("by_usedForTraining", (q) => q.eq("usedForTraining", false))
          .order("desc")
          .take(max);

    const examples = [];

    for (const row of rows) {
      if (row.imageCategory === "receipt") continue; // receipts export separately

      const hasGold = !!row.correctedLabelJson;
      if (goldOnly && !hasGold) continue;

      const labelRaw = row.correctedLabelJson || row.labelJson;
      if (!labelRaw) continue; // legacy row with no structured label — unusable

      let label: unknown = null;
      try {
        label = JSON.parse(labelRaw);
      } catch {
        continue;
      }

      examples.push({
        id: row._id,
        // Image: either inline base64 or a Drive pointer
        image: labelsOnly
          ? undefined
          : row.driveFileId
            ? { type: "drive" as const, fileId: row.driveFileId, url: row.driveUrl }
            : { type: "base64" as const, data: row.imageBase64 },
        imageWidth: row.imageWidth,
        imageHeight: row.imageHeight,

        // Target
        label,
        isGold: hasGold,
        correctedFields: row.correctedFields ?? [],

        // Weighting hints for the training script
        weight: hasGold ? (row.correctedFields?.length ? 3 : 2) : 1,

        meta: {
          scanType: row.scanType,
          provider: row.provider,
          barcode: row.barcode,
          storeId: row.storeId,
          detectedConfidence: row.detectedConfidence,
          timestamp: row.timestamp,
        },
      });
    }

    return {
      count: examples.length,
      goldCount: examples.filter((e) => e.isGold).length,
      examples,
    };
  },
});

/**
 * Corpus readiness — the dashboard number that answers
 * "when can we train our own model and stop paying for the API?"
 */
export const corpusStats = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query("trainingScans").withIndex("by_timestamp").order("desc").take(5000);

    const shelf = rows.filter((r) => r.imageCategory !== "receipt");
    const receipts = rows.filter((r) => r.imageCategory === "receipt");

    const withLabel = shelf.filter((r) => !!r.labelJson || !!r.correctedLabelJson);
    const gold = shelf.filter((r) => !!r.correctedLabelJson);
    const corrections = shelf.filter((r) => (r.correctedFields?.length ?? 0) > 0);
    const failures = shelf.filter(
      (r) => r.scanType === "failed-price-extraction" || r.scanType === "empty-ocr" || r.scanType === "error"
    );

    // Which fields do users correct most? Tells us where the model is weakest
    // and what the fine-tune most needs to fix.
    const fieldErrors: Record<string, number> = {};
    for (const r of shelf) {
      for (const f of r.correctedFields ?? []) {
        fieldErrors[f] = (fieldErrors[f] ?? 0) + 1;
      }
    }

    // Diversity: distinct stores is a proxy for tag-layout variety, which
    // matters more than raw volume for generalization.
    const distinctStores = new Set(shelf.map((r) => r.storeId).filter(Boolean));

    return {
      totalScans: rows.length,
      shelfTagScans: shelf.length,
      receiptScans: receipts.length,

      // The number that matters
      trainableExamples: withLabel.length,
      goldExamples: gold.length,
      userCorrections: corrections.length,
      hardNegatives: failures.length, // tags the model could NOT read

      distinctStores: distinctStores.size,
      fieldErrorCounts: fieldErrors,

      trainingTarget: SHELF_TAG_TRAINING_TARGET,
      readyToTrain: withLabel.length >= SHELF_TAG_TRAINING_TARGET,
      progressPct: Math.min(
        100,
        Math.round((withLabel.length / SHELF_TAG_TRAINING_TARGET) * 100)
      ),

      // Legacy rows captured before structured labels existed. They can only
      // ever train a price regressor, so we report them separately.
      legacyUnusable: shelf.length - withLabel.length,
    };
  },
});
