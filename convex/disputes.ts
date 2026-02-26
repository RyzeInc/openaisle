/**
 * convex/disputes.ts
 *
 * Dispute system for price observations
 * - Create disputes when users report different prices
 * - Query disputes by product/store
 * - Calculate discrepancies and discrepancy percentages
 */

import { mutation, query, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import type { Id, Doc } from "./_generated/dataModel";

/**
 * MUTATION: Create a new price dispute
 *
 * When a user reports a different price for an observed product,
 * we create a dispute record linking the challenged observation
 * to the new (challenger) price observation.
 */
export const createDispute = mutation({
  args: {
    observationId: v.id("priceObservations"),
    challengerReason: v.optional(v.string()),
    challengerPrice: v.number(),
  },
  handler: async (ctx, args) => {
    const { observationId, challengerReason, challengerPrice } = args;

    // Fetch the challenged observation
    const observation = await ctx.db.get(observationId);

    if (!observation) {
      throw new Error(`Observation ${observationId} not found`);
    }

    // Extract the challenged price in cents
    const challengedPriceCents = observation.priceCents;

    // Calculate discrepancies
    const discrepancyCents = Math.abs(
      challengerPrice - challengedPriceCents
    );
    const discrepancyPercent =
      challengedPriceCents > 0
        ? Math.abs(
            (challengerPrice - challengedPriceCents) /
              challengedPriceCents
          )
        : 0;

    // Create the dispute record
    const disputeId = await ctx.db.insert("observationDisputes", {
      challengedObservationId: observationId,
      challengerObservationId: observationId,
      challengerOwnerKey: "",
      challengedOwnerKey: observation.ownerKey,
      challengedPriceCents,
      challengerPriceCents: challengerPrice,
      discrepancyCents,
      discrepancyPercent,
      status: "open" as const,
      createdAt: Date.now(),
    });

    return {
      success: true,
      disputeId,
      status: "open",
      message: "Price dispute created",
      discrepancyCents,
      discrepancyPercent: (discrepancyPercent * 100).toFixed(2) + "%",
    };
  },
});

/**
 * QUERY: Get disputes by product and store
 *
 * Returns all open/confirmed disputes for a given product/store combination.
 * Joins with priceObservations to get context.
 */
export const getDisputesByProductAndStore = query({
  args: {
    productId: v.id("products"),
    storeId: v.id("stores"),
  },
  handler: async (ctx, args: any) => {
    const { productId, storeId } = args;

    // First, find all priceObservations for this product/store combo
    const observations = await ctx.db
      .query("priceObservations")
      .withIndex("by_store_product_time", (q) =>
        q.eq("storeId", storeId).eq("productId", productId)
      )
      .collect();

    if (observations.length === 0) {
      return [];
    }

    // Query disputes for each observation and collect them
    // Use the "by_challenged" index for efficient lookup
    const allDisputes: typeof observations extends Array<infer T> 
      ? Array<Doc<"observationDisputes">> 
      : never[] = [];

    for (const obs of observations) {
      const disputesForObs = await ctx.db
        .query("observationDisputes")
        .withIndex("by_challenged", (q) =>
          q.eq("challengedObservationId", obs._id)
        )
        .collect();

      allDisputes.push(...disputesForObs);
    }

    // Filter by status (only "open" or "confirmed")
    const disputes = allDisputes.filter(
      (d) => d.status === "open" || d.status === "confirmed"
    );

    // Fetch challenged and challenger observations for context
    const disputesWithContext = await Promise.all(
      disputes.map(async (dispute) => {
        const challengedObs = await ctx.db.get(
          dispute.challengedObservationId
        );
        const challengerObs = dispute.challengerObservationId
          ? await ctx.db.get(dispute.challengerObservationId)
          : null;

        return {
          disputeId: dispute._id,
          challengedPrice: (dispute.challengedPriceCents / 100).toFixed(2),
          challengerPrice: (dispute.challengerPriceCents / 100).toFixed(2),
          discrepancyCents: dispute.discrepancyCents,
          discrepancy: (dispute.discrepancyPercent * 100).toFixed(2) + "%",
          status: dispute.status,
          createdAt: dispute.createdAt,
          reason: "Price mismatch reported",
          // Additional context
          challengedObservedAt: challengedObs?.observedAt,
          challengerObservedAt: challengerObs?.observedAt,
        };
      })
    );

    // Sort by creation date (newest first)
    return disputesWithContext.sort(
      (a, b) => b.createdAt - a.createdAt
    );
  },
});

/**
 * QUERY: Get disputes by owner (for user's dispute history)
 *
 * Returns disputes filed by a specific user.
 */
export const getDisputesByOwner = query({
  args: {
    ownerKey: v.string(),
  },
  handler: async (ctx, args: any) => {
    const { ownerKey } = args;

    const disputes = await ctx.db
      .query("observationDisputes")
      .withIndex("by_challenger_owner", (q) =>
        q.eq("challengerOwnerKey", ownerKey)
      )
      .collect();

    // Filter by status
    const activeDisputes = disputes.filter(
      (d) => d.status === "open" || d.status === "confirmed"
    );

    return activeDisputes
      .map((dispute) => ({
        disputeId: dispute._id,
        challengedPrice: (dispute.challengedPriceCents / 100).toFixed(2),
        challengerPrice: (dispute.challengerPriceCents / 100).toFixed(2),
        discrepancy: (dispute.discrepancyPercent * 100).toFixed(2) + "%",
        status: dispute.status,
        createdAt: dispute.createdAt,
      }))
      .sort((a, b) => b.createdAt - a.createdAt);
  },
});

/**
 * QUERY: Get single dispute by ID
 */
export const getDisputeById = query({
  args: {
    disputeId: v.id("observationDisputes"),
  },
  handler: async (ctx, args: any) => {
    const { disputeId } = args;

    const dispute: any = await ctx.db.get(disputeId);

    if (!dispute) {
      return null;
    }

    const challengedObs: any = await ctx.db.get(
      dispute.challengedObservationId
    );
    const challengerObs: any = dispute.challengerObservationId
      ? await ctx.db.get(dispute.challengerObservationId)
      : null;

    return {
      disputeId: dispute._id,
      challengedPrice: (dispute.challengedPriceCents / 100).toFixed(2),
      challengerPrice: (dispute.challengerPriceCents / 100).toFixed(2),
      discrepancyCents: dispute.discrepancyCents,
      discrepancy: (dispute.discrepancyPercent * 100).toFixed(2) + "%",
      status: dispute.status,
      createdAt: dispute.createdAt,
      resolvedAt: dispute.resolvedAt || null,
      resolutionMethod: dispute.resolutionMethod || null,
      challengedObservedAt: challengedObs?.observedAt || null,
      challengerObservedAt: challengerObs?.observedAt || null,
      challengedStore: challengedObs?.storeId || null,
      challengerStore: challengerObs?.storeId || null,
    };
  },
});
