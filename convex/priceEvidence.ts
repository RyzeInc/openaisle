/**
 * convex/priceEvidence.ts
 * 
 * Handle evidence photo uploads and retrieval for price observations.
 * Manages storage and updates priceObservations with evidence links.
 */

import { internalMutation, query } from "./_generated/server";
import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";

/**
 * Update priceObservation with evidence photo reference.
 * 
 * Input:
 *   - observationId: ID of the priceObservation to attach evidence to
 *   - storageId: Convex storage ID (from client direct upload)
 *   - photoUrl: Public URL to the photo
 * 
 * Output:
 *   - success: true
 *   - observationId: The observation ID
 *   - photoUrl: Public URL to the stored photo
 *   - uploadedAt: Epoch timestamp
 */
export const linkEvidencePhoto = internalMutation({
  args: {
    observationId: v.id("priceObservations"),
    storageId: v.id("_storage"),
    photoUrl: v.string(),
  },
  handler: async (ctx, { observationId, storageId, photoUrl }) => {
    const now = Date.now();

    // Verify observation exists
    const observation = await ctx.db.get(observationId);
    if (!observation) {
      throw new Error("Price observation not found");
    }

    // Get current dataQualityFlags (if any) and append photo_verified
    const existingFlags = observation.dataQualityFlags ?? [];
    const hasPhotoFlag = existingFlags.includes("photo_verified");
    const newFlags = hasPhotoFlag 
      ? existingFlags 
      : [...existingFlags, "photo_verified"];

    // Update observation with evidence
    await ctx.db.patch(observationId, {
      evidencePhotoUrl: photoUrl,
      evidencePhotoStorageId: storageId,
      dataQualityFlags: newFlags,
    });

    return {
      success: true,
      observationId,
      photoUrl,
      uploadedAt: now,
    };
  },
});

/**
 * Fetch evidence photo URL and metadata for a price observation.
 * 
 * Input:
 *   - observationId: ID of the priceObservation
 * 
 * Output:
 *   - success: true
 *   - photoUrl: Public URL to the photo
 *   - storageId: Convex storage reference ID
 *   - uploadedAt: When the observation was made (observedAt)
 *   - observationId: Echo of request ID
 */
export const getEvidencePhoto = query({
  args: {
    observationId: v.id("priceObservations"),
  },
  handler: async (ctx, { observationId }) => {
    // Fetch the observation
    const observation = await ctx.db.get(observationId);
    if (!observation) {
      throw new Error("Price observation not found");
    }

    // Check if evidence exists
    if (!observation.evidencePhotoStorageId) {
      throw new Error("No evidence photo found for this observation");
    }

    // Get the photo URL from storage
    const photoUrl = await ctx.storage.getUrl(observation.evidencePhotoStorageId);
    if (!photoUrl) {
      throw new Error("Failed to retrieve photo URL");
    }

    return {
      success: true,
      photoUrl,
      storageId: observation.evidencePhotoStorageId,
      uploadedAt: observation.observedAt,
      observationId,
    };
  },
});
