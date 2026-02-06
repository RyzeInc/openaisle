/**
 * convex/trainingQueries.ts
 * 
 * Queries and mutations for training data (separate from actions that use Node.js)
 */

import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

/**
 * Helper: Find scan by image hash (for deduplication)
 * Called by action to check if image already exists
 */
export const findByImageHash = query({
  args: {
    imageHash: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("trainingScans")
      .withIndex("by_imageHash", (q) => q.eq("imageHash", args.imageHash))
      .first();
  },
});

/**
 * Helper: Insert training scan
 * Called by action after deduplication check passes
 */
export const insertTrainingScan = mutation({
  args: {
    imageBase64: v.string(),
    imageHash: v.string(),
    detectedPrice: v.optional(v.number()),
    detectedConfidence: v.optional(v.number()),
    correctedPrice: v.optional(v.number()),
    userCorrected: v.boolean(),
    storeId: v.optional(v.string()),
    barcode: v.optional(v.string()),
    modelVersion: v.string(),
    timestamp: v.number(),
    usedForTraining: v.boolean(),
    // Google Drive fields (optional — populated when Drive is configured)
    driveFileId: v.optional(v.string()),
    driveUrl: v.optional(v.string()),
    driveViewLink: v.optional(v.string()),
    imageCategory: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // If image was uploaded to Drive, store a placeholder instead of full base64
    // to save Convex storage. Keep base64 as fallback if Drive upload failed.
    const data = { ...args };
    if (data.driveFileId && data.driveUrl) {
      // Replace the full base64 with a short marker — the image lives in Drive now
      data.imageBase64 = `[drive:${data.driveFileId}]`;
    }
    return await ctx.db.insert("trainingScans", data);
  },
});

/**
 * Get all pending training data (not yet used for training)
 * Called by Monday morning script to fetch data for fine-tuning
 */
export const getPendingScans = query({
  args: {},
  handler: async (ctx) => {
    // Get all scans that haven't been used for training yet
    const pending = await ctx.db
      .query("trainingScans")
      .withIndex("by_usedForTraining", (q) => q.eq("usedForTraining", false))
      .collect();

    return pending;
  },
});

/**
 * Get corrections only (where model was wrong)
 * More valuable for training than correct predictions
 */
export const getPendingCorrections = query({
  args: {},
  handler: async (ctx) => {
    // Only corrections - where user had to fix the model
    const corrections = await ctx.db
      .query("trainingScans")
      .withIndex("by_userCorrected", (q) => q.eq("userCorrected", true))
      .collect()
      .then((scans) => scans.filter((s) => !s.usedForTraining));

    return corrections;
  },
});

/**
 * Get statistics about training data
 * Useful for monitoring how much data we've collected
 */
export const getStats = query({
  args: {},
  handler: async (ctx) => {
    const allScans = await ctx.db.query("trainingScans").collect();
    const corrections = allScans.filter((s) => s.userCorrected);
    const pending = allScans.filter((s) => !s.usedForTraining);
    const pendingCorrections = pending.filter((s) => s.userCorrected);

    return {
      totalScans: allScans.length,
      totalCorrections: corrections.length,
      pendingScans: pending.length,
      pendingCorrections: pendingCorrections.length,
      lastScanTime: allScans.length > 0 ? allScans[allScans.length - 1].timestamp : null,
      readyForTraining: pendingCorrections.length >= 50,  // Train when we have 50+ corrections
    };
  },
});

/**
 * Export training data as JSON for the Python training script
 * This is what your Monday morning script downloads
 */
export const exportForTraining = query({
  args: {},
  handler: async (ctx) => {
    const pending = await ctx.db
      .query("trainingScans")
      .withIndex("by_usedForTraining", (q) => q.eq("usedForTraining", false))
      .collect();

    // Format for training script
    return {
      timestamp: new Date().toISOString(),
      totalSamples: pending.length,
      samples: pending.map((scan) => ({
        image_base64: scan.imageBase64,
        image_url: scan.driveUrl ?? null,           // Prefer Drive URL for image retrieval
        drive_file_id: scan.driveFileId ?? null,
        detected_price: scan.detectedPrice,
        correct_price: scan.userCorrected ? scan.correctedPrice : scan.detectedPrice,
        store_id: scan.storeId,
        barcode: scan.barcode,
        model_version: scan.modelVersion,
        was_correction: scan.userCorrected,
      })),
    };
  },
});

/**
 * Mark scans as used for training
 * Called after fine-tuning run completes
 */
export const markScansAsUsed = mutation({
  args: {
    scanIds: v.array(v.id("trainingScans")),
    trainingRunId: v.string(),
  },
  handler: async (ctx, args) => {
    for (const scanId of args.scanIds) {
      await ctx.db.patch(scanId, {
        usedForTraining: true,
        trainingRunId: args.trainingRunId,
      });
    }

    return { marked: args.scanIds.length };
  },
});
