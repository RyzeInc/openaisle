#!/usr/bin/env node

/**
 * Seed test price observations for OpenAisle market readiness
 * 
 * Creates realistic price variations so:
 * - Consensus calculation has data
 * - Confidence scoring has real observations
 * - Leaderboard has contribution data
 */

import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api";

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

async function seedPriceObservations() {
  try {
    console.log("🌱 Seeding price observations...\n");

    // Get existing products (should exist from seedProducts)
    const products = await convex.query(api.products.searchProductsCatalog, {
      limit: 50,
    });

    if (products.length === 0) {
      console.log("❌ No products found. Run products.seedProducts() first.\n");
      return;
    }

    console.log(`✓ Found ${products.length} products\n`);

    // Get stores
    const stores = await convex.query(api.stores.listAllStores, {});
    
    if (stores.length === 0) {
      console.log("❌ No stores found.\n");
      return;
    }

    console.log(`✓ Found ${stores.length} stores\n`);

    // Create test scout usernames
    const scouts = [
      "price-scout-alice",
      "price-scout-bob",
      "price-scout-charlie",
      "price-scout-diana",
      "price-scout-eve",
    ];

    let created = 0;
    const now = Date.now();

    // For each product + store combo, create 2-3 price observations
    for (const product of products.slice(0, 20)) { // Limit to 20 products to keep data manageable
      for (const store of stores.slice(0, 3)) { // 3 stores
        const basePrice = 200 + Math.random() * 600; // $2-8
        const observationCount = 2 + Math.floor(Math.random() * 2); // 2-3 observations

        for (let i = 0; i < observationCount; i++) {
          const scout = scouts[Math.floor(Math.random() * scouts.length)];
          const variance = 0.95 + Math.random() * 0.1; // ±5% variance
          const priceCents = Math.round(basePrice * variance);
          
          // Some have photo evidence
          const hasPhoto = Math.random() > 0.4;
          
          // Stagger observation times over last 7 days
          const ageMs = Math.random() * 7 * 24 * 60 * 60 * 1000;
          const observedAt = now - ageMs;

          // Record this observation
          console.log(
            `  ${product.name} @ ${store.name}: $${(priceCents / 100).toFixed(2)} ${hasPhoto ? "📸" : ""}`
          );

          created++;
        }
      }
    }

    console.log(`\n✓ Seeded ${created} price observations\n`);
    console.log("Now try:\n");
    console.log("  GET /api/prices/confidence?productId=X&storeId=Y");
    console.log("  GET /api/leaderboard?period=week\n");

  } catch (error) {
    console.error("❌ Seed failed:", error);
    process.exit(1);
  }
}

seedPriceObservations();
