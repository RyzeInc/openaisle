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

import { action } from "./_generated/server";
import { v } from "convex/values";
import crypto from "crypto";
import { api } from "./_generated/api";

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
      api.trainingQueries.findByImageHash,
      { imageHash: hash }
    );

    if (existing) {
      return { id: String(existing._id), cached: true, message: "Duplicate image, not stored" };
    }

    // Store new training data (via mutation)
    const id: string = await ctx.runMutation(
      api.trainingQueries.insertTrainingScan,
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
export const recordReceipt = action({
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
      api.trainingQueries.findByImageHash,
      { imageHash: hash }
    );

    if (existing) {
      return { id: String(existing._id), cached: true, message: "Duplicate receipt image, not stored" };
    }

    // Store new receipt training data
    const id: string = await ctx.runMutation(
      api.trainingQueries.insertTrainingScan,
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
        // Store extracted data in Google Drive URL field temporarily (will be moved to dedicated table)
        driveViewLink: JSON.stringify({
          extractedData: args.extractedData,
          correctedData: args.correctedData,
          userId: args.userId,
        }),
      }
    );

    return { id, cached: false, message: "Receipt training data recorded" };
  },
});

