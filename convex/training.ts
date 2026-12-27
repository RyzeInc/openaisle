/**
 * convex/training.ts
 * 
 * Self-improving ML system - Action with Node.js support
 * - Records user corrections to training scans table (deduplicates via SHA256)
 * - HTTP endpoint calls this action via Convex API
 * 
 * Note: Must be an Action (not Mutation) to use Node.js crypto
 * For queries, see trainingQueries.ts
 */

"use node";

import { action, internalAction } from "./_generated/server";
import { v } from "convex/values";
import crypto from "crypto";
import { internal } from "./_generated/api";

/**
 * Record a scan result and user correction
 * Called via HTTP from app/api/training/record-scan
 * Uses Action (not Mutation) to enable Node.js crypto for deduplication
 * Then calls mutation to actually insert
 */
export const recordScan = action({
  args: {
    imageBase64: v.string(),  // base64 encoded image
    detectedPrice: v.optional(v.number()),
    detectedConfidence: v.optional(v.number()),
    correctedPrice: v.optional(v.number()),
    userCorrected: v.boolean(),
    storeId: v.optional(v.string()),
    barcode: v.optional(v.string()),
    modelVersion: v.string(),
    // Google Drive fields (optional)
    driveFileId: v.optional(v.string()),
    driveUrl: v.optional(v.string()),
    driveViewLink: v.optional(v.string()),
    imageCategory: v.optional(v.string()),
    // Full structured label — without this a scan can only ever train a
    // price regressor, not a shelf-tag understander.
    labelJson: v.optional(v.string()),
    correctedLabelJson: v.optional(v.string()),
    correctedFields: v.optional(v.array(v.string())),
    scanType: v.optional(v.string()),
    provider: v.optional(v.string()),
    latencyMs: v.optional(v.number()),
    imageWidth: v.optional(v.number()),
    imageHeight: v.optional(v.number()),
  },
  handler: async (ctx, args): Promise<{ id: string; cached: boolean; message: string }> => {
    // Hash the image to avoid storing exact duplicates
    // (Only possible in Action with "use node")
    const hash = crypto
      .createHash("sha256")
      .update(args.imageBase64.slice(0, 1000))  // hash first 1000 chars to be fast
      .digest("hex");

    // Check if we already have this exact image (via query)
    const existing = await ctx.runQuery(
      internal.trainingQueries.findByImageHash,
      { imageHash: hash }
    );

    if (existing) {
      return { id: String(existing._id), cached: true, message: "Duplicate image, not stored" };
    }

    // Store new training data (via mutation)
    const id: string = await ctx.runMutation(
      internal.trainingQueries.insertTrainingScan,
      {
        imageBase64: args.imageBase64,
        imageHash: hash,
        detectedPrice: args.detectedPrice,
        detectedConfidence: args.detectedConfidence,
        correctedPrice: args.correctedPrice,
        userCorrected: args.userCorrected,
        storeId: args.storeId,
        barcode: args.barcode,
        modelVersion: args.modelVersion,
        timestamp: Date.now(),
        usedForTraining: false,
        // Google Drive fields
        driveFileId: args.driveFileId,
        driveUrl: args.driveUrl,
        driveViewLink: args.driveViewLink,
        imageCategory: args.imageCategory,
        // Structured label
        labelJson: args.labelJson,
        correctedLabelJson: args.correctedLabelJson,
        correctedFields: args.correctedFields,
        scanType: args.scanType,
        provider: args.provider,
        latencyMs: args.latencyMs,
        imageWidth: args.imageWidth,
        imageHeight: args.imageHeight,
      }
    );

    return { id, cached: false, message: "Training data recorded" };
  },
});

/**
 * Record a receipt training result
 * Called via HTTP from app/api/training/record-receipt
 * Stores receipt images and extracted data for receipt parsing ML improvement
 */
export const recordReceipt = internalAction({
  args: {
    imageBase64: v.string(),
    extractedData: v.any(), // Receipt extraction data (products, prices, etc.)
    correctedData: v.optional(v.any()), // User corrections if any
    userCorrected: v.boolean(),
    storeId: v.optional(v.string()),
    userId: v.optional(v.string()),
    modelVersion: v.string(),
  },
  handler: async (ctx, args): Promise<{ id: string; cached: boolean; message: string }> => {
    // Hash the image to avoid storing exact duplicates
    const hash = crypto
      .createHash("sha256")
      .update(args.imageBase64.slice(0, 1000))
      .digest("hex");

    // Check if we already have this exact receipt image
    const existing = await ctx.runQuery(
      internal.trainingQueries.findByImageHash,
      { imageHash: hash }
    );

    if (existing) {
      return { id: String(existing._id), cached: true, message: "Duplicate receipt image, not stored" };
    }

    // Store new receipt training data
    const id: string = await ctx.runMutation(
      internal.trainingQueries.insertTrainingScan,
      {
        imageBase64: args.imageBase64,
        imageHash: hash,
        // For receipts, we store extracted data as JSON instead of price detection
        detectedPrice: undefined,
        detectedConfidence: undefined,
        correctedPrice: undefined,
        userCorrected: args.userCorrected,
        storeId: args.storeId,
        barcode: undefined,
        modelVersion: args.modelVersion,
        timestamp: Date.now(),
        usedForTraining: false,
        imageCategory: "receipt", // Mark as receipt training data
        scanType: "receipt",
        provider: "groq-vision",
        // Structured receipt data now lives in dedicated label fields rather
        // than being smuggled through driveViewLink.
        labelJson: JSON.stringify(args.extractedData ?? null),
        correctedLabelJson: args.correctedData
          ? JSON.stringify(args.correctedData)
          : undefined,
      }
    );

    return { id, cached: false, message: "Receipt training data recorded" };
  },
});

