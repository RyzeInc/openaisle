# OpenAisle Seed Data Guide

This guide explains how to run the `seedPriceObservations` mutation to populate test data for the trust system and consensus calculation.

## Overview

The seed mutation (`convex/seeds.ts`) creates realistic price observation data across product+store combinations to enable:

- ✅ Trust system testing (observer reputation, corroboration)
- ✅ Consensus calculation validation
- ✅ Data quality scoring verification
- ✅ Market dashboard stats seeding

**Target:** 30–50 test observations ready for analysis

## Data Structure

### What Gets Created

For each **product+store** combination:

- **2–3 price observations** per combo
- **Varied prices** (±5% from base, $0.50–$100)
- **Observation dates** spread over the last 7 days
- **Photo verification** ~50% of observations (random)
- **Observer reputation** 60–90 (simulated)
- **Contribution log entries** (type: `price_scan`, points: 10–15 base + photo bonus)

### Schema Alignment

All fields are mapped directly to existing schema (no schema changes):

```
priceObservations:
  ├─ ownerKey: "seed-observer-{n}"
  ├─ storeId: (real store ID)
  ├─ productId: (real product ID)
  ├─ priceCents: (varied ±5%)
  ├─ priceBasis: "each"
  ├─ observedAt: (spread over 7 days)
  ├─ evidencePhotoUrl: (50% populated)
  ├─ observerReputationAtTime: 60–90
  ├─ matchConfidence: "high" (photo) or "medium"
  ├─ source: "manual"
  └─ dataQualityFlags: ["photo_verified"] if hasPhoto

contributionLog:
  ├─ userId: (seed user ID)
  ├─ type: "price_scan"
  ├─ referenceId: (observation ID)
  ├─ pointsEarned: 10 + (5 if photo)
  └─ createdAt: (matches observation date)
```

## How to Run

### Prerequisites

1. **Database seeded with products & stores**
   - Ensure you have at least 10 products and 3 stores in your DB
   - Run this first if needed:
     ```bash
     cd /Users/desel/Documents/openaisle
     npx convex run stores:ensureSeeded
     ```

2. **Convex CLI installed & authenticated**
   ```bash
   npm install -g convex
   # Ensure you're logged in and in the right project
   npx convex status
   ```

### Run the Mutation

**Option A: Via Convex Dashboard (Easiest)**

1. Go to [Convex Dashboard](https://dashboard.convex.dev)
2. Select your OpenAisle project
3. Navigate to **Functions** → **Mutations**
4. Search for `seeds:seedPriceObservations`
5. Click the function and press **Test**
6. Leave args empty (uses defaults) or customize:
   ```json
   {
     "productLimit": 10,
     "storeLimit": 3,
     "obsPerCombo": 2
   }
   ```
7. Click **Send** and watch the mutation run

**Option B: Via CLI (Advanced)**

```bash
cd /Users/desel/Documents/openaisle

# Run with defaults (10 products, 3 stores, 2 obs per combo)
npx convex run seeds:seedPriceObservations

# Run with custom args
npx convex run seeds:seedPriceObservations -a '{"productLimit": 5, "storeLimit": 2, "obsPerCombo": 3}'
```

**Option C: Via Web App (If Implemented)**

If you have a UI component that calls this:
```typescript
import { api } from "convex/_generated/api";
import { useMutation } from "convex/react";

const seedMutation = useMutation(api.seeds.seedPriceObservations);
await seedMutation.mutate({ productLimit: 10, storeLimit: 3 });
```

## Expected Output

On success, you'll see:

```json
{
  "ok": true,
  "createdObservations": 60,
  "createdLogs": 60,
  "productsUsed": 10,
  "storesUsed": 3,
  "seedUser": "5a8b9f2c0d1e4f..."
}
```

This means:
- ✅ 60 price observations created (10 products × 3 stores × 2–3 each)
- ✅ 60 contribution log entries created
- ✅ 10 products and 3 stores used
- ✅ A dedicated "seed-user" account created to track contributions

### Troubleshooting

**Error: "No products found in database"**
- Solution: Seed products first
  ```bash
  npx convex run products:seedSampleProducts
  # or manually add products
  ```

**Error: "No stores found in database"**
- Solution: Seed stores first
  ```bash
  npx convex run stores:ensureSeeded
  ```

**Error: "Failed to create or get seed user"**
- Solution: Uncommon, but check database permissions
- Contact: Check Convex logs for details

## Verification

After running the mutation, verify the data:

**Option A: Via Dashboard**

1. Go to **Data** → **priceObservations**
2. Filter by `ownerKey` = "seed-observer-*"
3. You should see ~60 observations

**Option B: Via Mutation**

```bash
npx convex run seeds:verifySeedData
```

Expected output:
```json
{
  "totalObservations": 75,
  "seedObservations": 60,
  "totalLogs": 50,
  "seedLogs": 60,
  "averageObservationPrice": 5023,
  "observationsWithPhotos": 31
}
```

This tells you:
- 60 seed observations were created
- ~50% have photo verification (31/60)
- Average price is $50.23

## Cleanup (Optional)

To remove all seed data and start fresh:

```bash
npx convex run seeds:cleanupSeedData
```

This deletes:
- All observations with `ownerKey` matching "seed-observer-*"
- All corresponding contribution logs

⚠️ **Warning:** This is permanent. Double-check before running.

## Advanced Usage

### Custom Parameters

Adjust the mutation call to control seeding:

```bash
# Small dataset (5 products, 2 stores, 2 obs each = 20 observations)
npx convex run seeds:seedPriceObservations -a '{"productLimit": 5, "storeLimit": 2, "obsPerCombo": 2}'

# Large dataset (20 products, 5 stores, 3 obs each = 300 observations)
npx convex run seeds:seedPriceObservations -a '{"productLimit": 20, "storeLimit": 5, "obsPerCombo": 3}'

# Ultra-sparse (2 products, 1 store, 1 obs each = 2 observations)
npx convex run seeds:seedPriceObservations -a '{"productLimit": 2, "storeLimit": 1, "obsPerCombo": 1}'
```

### Randomization

The mutation includes realistic randomization:

- **Price variance:** Each observation ±5% from base price
- **Dates:** Spread uniformly over the past 7 days
- **Photos:** 50% probability per observation
- **Reputation:** 60–90 range per observer
- **Photo bonus:** +5 points if photo included

## Next Steps

### Testing the Trust System

Once seeded, test consensus calculation:

```bash
npx convex run priceConsensus:calculateConsensusForProduct -a '{"productId": "..."}'
```

### Monitoring

Check leaderboard stats:

```bash
npx convex run leaderboard:getLeaderboard -a '{"limit": 10}'
```

### Cleanup & Re-run

To iterate on trust logic without keeping test data:

```bash
# Cleanup
npx convex run seeds:cleanupSeedData

# Re-run with new parameters
npx convex run seeds:seedPriceObservations -a '{"productLimit": 15, "storeLimit": 4}'
```

## File Reference

- **Mutation code:** `/Users/desel/Documents/openaisle/convex/seeds.ts`
- **Index export:** `/Users/desel/Documents/openaisle/convex/index.ts` (updated)
- **Schema reference:** `/Users/desel/Documents/openaisle/convex/schema.ts`

## Questions?

Refer to:
- [Convex Mutations Docs](https://docs.convex.dev/functions/mutations)
- Schema comments in `convex/schema.ts`
- Existing mutation patterns in `convex/market.ts`, `convex/products.ts`

---

**Status:** ✅ Ready to seed  
**Last Updated:** 2026-02-26  
**Test Coverage:** 30–300 observations (configurable)
