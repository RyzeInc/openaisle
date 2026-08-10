/**
 * convex/selfSufficiency.ts
 *
 * MEASURES INDEPENDENCE FROM OUTSIDE SERVICES.
 *
 * The standing principle (docs/EXTERNAL_DEPENDENCIES.md) is that external
 * APIs are a bootstrap, never a permanent requirement. That principle is only
 * real if it is measured — otherwise the codebase quietly accumulates
 * dependencies and nobody notices until the vendor changes terms.
 *
 * This module computes independence per capability from data we ALREADY
 * store (provenance columns), so it needs no extra instrumentation and
 * cannot itself drift out of sync with reality:
 *
 *   products.source          → where product identity came from
 *   shorthandMemory.source   → receipt matches we own vs guessed
 *   trainingScans.provider   → who read our shelf tags
 *
 * The headline number is the share of work our own data can serve today.
 */

import { query } from "./_generated/server";

/** Corpus size at which a shelf-tag model fine-tune becomes worthwhile. */
const SHELF_MODEL_TARGET = 1500;

export const report = query({
  args: {},
  handler: async (ctx) => {
    // ── Product identity: OFF dependency ────────────────────────────────
    // Every product we hold locally is one barcode scan that no longer needs
    // to reach Open Food Facts.
    const products = await ctx.db.query("products").take(20000);
    const bySource: Record<string, number> = {};
    for (const p of products) {
      const s = p.source ?? "unknown";
      bySource[s] = (bySource[s] ?? 0) + 1;
    }
    // Products we could serve without OFF being reachable right now.
    // (Cached OFF rows count — the data is already ours on disk.)
    const locallyServable = products.length;
    // Images still pointing at OFF's CDN are a live third-party dependency
    // even when the product row itself is cached.
    const hotlinkedImages = products.filter((p) =>
      (p.imageUrl ?? "").includes("openfoodfacts.org"),
    ).length;

    // ── Receipt matching: already independent after warmup ──────────────
    const memory = await ctx.db.query("shorthandMemory").take(20000);
    const humanVerified = memory.filter(
      (m) => m.source === "user_confirmed" || m.source === "user_corrected",
    ).length;
    const totalConfirms = memory.reduce((s, m) => s + m.confirmCount, 0);
    // Each repeat confirmation is a lookup we did NOT send to OFF/an LLM.
    const lookupsAvoided = Math.max(0, totalConfirms - memory.length);

    // ── Shelf-tag reading: progress toward our own model ────────────────
    const scans = await ctx.db.query("trainingScans").withIndex("by_timestamp").order("desc").take(5000);
    const shelfScans = scans.filter((s) => s.imageCategory !== "receipt");
    const trainable = shelfScans.filter((s) => !!s.labelJson || !!s.correctedLabelJson);
    const gold = shelfScans.filter((s) => !!s.correctedLabelJson);

    const byProvider: Record<string, number> = {};
    for (const s of shelfScans) {
      const p = s.provider ?? "unknown";
      byProvider[p] = (byProvider[p] ?? 0) + 1;
    }
    // Reads already served by our own on-device model.
    const localReads = Object.entries(byProvider)
      .filter(([k]) => k.startsWith("local"))
      .reduce((sum, [, v]) => sum + v, 0);

    const pct = (n: number, d: number) => (d > 0 ? Math.round((n / d) * 100) : 0);

    return {
      capabilities: {
        barcodeDecoding: {
          status: "independent" as const,
          detail: "ZXing runs on-device; no network call.",
          selfSufficiencyPct: 100,
        },

        productIdentity: {
          status: locallyServable > 0 ? ("bootstrapping" as const) : ("dependent" as const),
          detail:
            "Barcode → product still falls back to the Open Food Facts API. " +
            "Every cached product is one scan that no longer needs it.",
          localCatalogSize: locallyServable,
          bySource,
          hotlinkedImages,
          // Exit path is a bulk OFF dump ingest, not accumulation alone —
          // see docs/EXTERNAL_DEPENDENCIES.md.
          exitPath: "Ingest OFF bulk dump into products table",
        },

        receiptMatching: {
          status: memory.length > 0 ? ("independent" as const) : ("bootstrapping" as const),
          detail:
            "Learned shorthand memory answers repeat lines with no external call. " +
            "Independence grows monotonically with use.",
          learnedMappings: memory.length,
          humanVerified,
          humanVerifiedPct: pct(humanVerified, memory.length),
          externalLookupsAvoided: lookupsAvoided,
        },

        shelfTagReading: {
          status: localReads > 0 ? ("independent" as const) : ("bootstrapping" as const),
          detail:
            "Vision API acts as teacher; each labeled scan moves us toward our own model.",
          trainableExamples: trainable.length,
          goldExamples: gold.length,
          target: SHELF_MODEL_TARGET,
          progressPct: Math.min(100, pct(trainable.length, SHELF_MODEL_TARGET)),
          readsByProvider: byProvider,
          readsServedLocallyPct: pct(localReads, shelfScans.length),
          readyToTrain: trainable.length >= SHELF_MODEL_TARGET,
        },
      },

      // One number for the dashboard: how much of the core loop can run
      // without any outside service today.
      summary: {
        // Barcode decode is fully ours; receipt matching is ours once warm;
        // product identity and tag reading are still bootstrapping.
        independentCapabilities: [
          true, // barcode decoding
          memory.length > 0, // receipt matching
          false, // product identity — needs the bulk dump
          localReads > 0, // shelf tag reading
        ].filter(Boolean).length,
        totalCapabilities: 4,
        biggestRemainingDependency:
          localReads === 0 && trainable.length < SHELF_MODEL_TARGET
            ? "Open Food Facts API (product identity) — no exit path implemented yet"
            : "Open Food Facts API (product identity)",
      },
    };
  },
});
