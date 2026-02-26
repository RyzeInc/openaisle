/**
 * convex/priceConsensus.ts
 * 
 * Price consensus & confidence scoring logic
 * Builds consensus price from multiple observations and computes confidence metrics
 */

import { query } from "./_generated/server";
import { v } from "convex/values";

/**
 * Confidence breakdown details
 */
interface ReasonCounts {
  photoVerified: number;
  corroborations: number;
  fresh: boolean;
  highRepObservers: number;
}

/**
 * Full consensus result with confidence details
 */
interface PriceConsensusResult {
  success: boolean;
  product?: {
    id: string;
    upc: string;
    name: string;
  };
  store?: {
    id: string;
    name: string;
  };
  price?: number; // cents
  consensusScore?: number; // 0-1 confidence
  observationCount?: number;
  lastUpdated?: number; // epoch ms
  reasonCounts?: ReasonCounts;
  message?: string;
  error?: string;
}

/**
 * Get price consensus for a product at a specific store
 * 
 * Returns:
 * - consensusScore: weighted confidence 0-1
 * - priceCents: the consensus price
 * - observationCount: number of observations backing it
 * - reasonCounts: detailed breakdown of what supports confidence
 * - lastUpdated: most recent observation timestamp
 */
export const getPriceConsensus = query({
  args: {
    productId: v.id("products"),
    storeId: v.id("stores"),
  },
  handler: async (ctx, { productId, storeId }): Promise<PriceConsensusResult> => {
    // Fetch product and store
    const product = await ctx.db.get(productId);
    if (!product) {
      return {
        success: false,
        error: "Product not found",
      };
    }

    const store = await ctx.db.get(storeId);
    if (!store) {
      return {
        success: false,
        error: "Store not found",
      };
    }

    // Get all price observations for this product at this store
    const observations = await ctx.db
      .query("priceObservations")
      .withIndex("by_store_product_time", (q) =>
        q.eq("storeId", storeId).eq("productId", productId)
      )
      .order("desc")
      .collect();

    if (observations.length === 0) {
      return {
        success: false,
        error: "No price observations found",
      };
    }

    // Filter out archived observations
    const activeObs = observations.filter((o) => !o.archivedAt);
    if (activeObs.length === 0) {
      return {
        success: false,
        error: "All observations archived",
      };
    }

    // Sort by most recent first
    const sorted = activeObs.sort((a, b) => b.observedAt - a.observedAt);

    // Calculate consensus price using weighted average
    // Weight: recency + observer reputation + photo evidence
    let totalWeight = 0;
    let weightedSum = 0;
    const now = Date.now();
    const day24h = 24 * 60 * 60 * 1000;

    for (const obs of sorted) {
      let weight = 1;

      // Recent observations get more weight (exponential decay)
      const ageMs = now - obs.observedAt;
      const ageHours = ageMs / (60 * 60 * 1000);
      const recencyWeight = Math.exp(-ageHours / 168); // 1-week half-life
      weight *= recencyWeight;

      // Photo-verified observations get extra weight
      if (obs.evidencePhotoStorageId) {
        weight *= 1.5;
      }

      // Observer reputation boost (if available)
      if (obs.observerReputationAtTime && obs.observerReputationAtTime > 70) {
        weight *= 1.2;
      }

      weightedSum += obs.priceCents * weight;
      totalWeight += weight;
    }

    const priceCents = Math.round(weightedSum / totalWeight);

    // Build reason counts for confidence breakdown
    const reasonCounts: ReasonCounts = {
      photoVerified: sorted.filter((o) => o.evidencePhotoStorageId).length,
      corroborations: sorted.filter((o) => o.corroborationCount && o.corroborationCount > 0).length,
      fresh: sorted[0] && now - sorted[0].observedAt < day24h,
      highRepObservers: sorted.filter((o) => o.observerReputationAtTime && o.observerReputationAtTime > 70)
        .length,
    };

    // Calculate confidence score (0-1)
    // Base: number of observations / some reference (e.g., 5+ observations = high confidence)
    const observationConfidence = Math.min(sorted.length / 5, 1);

    // Photo verification bonus
    const photoBonus = reasonCounts.photoVerified > 0 ? 0.2 : 0;

    // Recency bonus
    const recencyBonus = reasonCounts.fresh ? 0.15 : 0;

    // Corroboration bonus
    const corroborationBonus = Math.min(reasonCounts.corroborations / 3, 0.15);

    // High-rep observer bonus
    const repBonus = reasonCounts.highRepObservers > 0 ? 0.1 : 0;

    // Composite score (capped at 1.0)
    const consensusScore = Math.min(
      observationConfidence + photoBonus + recencyBonus + corroborationBonus + repBonus,
      1.0
    );

    // Generate human-readable message
    const messages: string[] = [];
    const percentage = Math.round(consensusScore * 100);
    messages.push(`${percentage}% confident`);

    if (reasonCounts.corroborations > 0) {
      messages.push(`${reasonCounts.corroborations} corroboration${reasonCounts.corroborations > 1 ? "s" : ""}`);
    }

    if (reasonCounts.photoVerified > 0) {
      messages.push("photo verified");
    }

    if (reasonCounts.fresh) {
      messages.push("<24h old");
    }

    const message = messages.join(", ");

    return {
      success: true,
      product: {
        id: productId as unknown as string,
        upc: product.upc,
        name: product.name || product.displayName || "Unknown",
      },
      store: {
        id: storeId as unknown as string,
        name: store.displayName || store.name || "Unknown",
      },
      price: priceCents,
      consensusScore,
      observationCount: sorted.length,
      lastUpdated: sorted[0]?.observedAt,
      reasonCounts,
      message,
    };
  },
});
