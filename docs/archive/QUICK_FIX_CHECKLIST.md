# Quick Fix Checklist (Run These Now)

## Step 1: Fix Module Exports (2 minutes)

### Edit: `convex/index.ts`

**Current state:** Missing leaderboard export

**Add this line after line 12:**
```typescript
export * as leaderboard from "./leaderboard.js";
```

**File should now have:**
```typescript
// convex/index.ts
export * as messages from "./messages.js";
export * as posts from "./posts.js";
export * as items from "./items.js";
export * as users from "./users.js";

// price transparency foundations
export * as stores from "./stores.js";
export * as products from "./products.js";
export * as scans from "./scans.js";
export * as priceEvidence from "./priceEvidence.js";
export * as baskets from "./baskets.js";
export * as priceConsensus from "./priceConsensus.js";
export * as leaderboard from "./leaderboard.js";  // ← ADD THIS

// disputes & quality control
export * as disputes from "./disputes.js";

// ... rest of file
```

**Time:** 1 minute

---

## Step 2: Run Convex Codegen (3 minutes)

```bash
cd /Users/desel/Documents/openaisle
npx convex codegen
```

**What to watch for:**
- If it says "✓ Generated convex/_generated/api.ts" → SUCCESS
- If it errors → Check Step 1 (exports must be correct)

**Expected output:**
```
✓ Generated convex/_generated/api.ts (1234 bytes)
```

**Time:** 3 minutes (plus any error fixing)

---

## Step 3: Build the App (5 minutes)

```bash
npm run build
```

**What to watch for:**
```
✓ Ready in 45s
```

**If it fails:**
- Check error message
- Most likely: Missing import in API route or component
- Look for "Cannot find module" or "Type 'X' is not assignable"

**Time:** 5 minutes (plus debugging if issues)

---

## Step 4: Verify APIs Work (10 minutes)

### 4a: Start dev server
```bash
npm run dev
```

Wait for "ready - started server on 0.0.0.0:3000"

### 4b: Test consensus endpoint

**Via curl (or Postman):**
```bash
curl "http://localhost:3000/api/prices/confidence?productId=PRODUCT_ID&storeId=STORE_ID"
```

**Expected response (200):**
```json
{
  "success": true,
  "confidence": 0.87,
  "message": "87% confident: 3 corroborations, photo verified, <24h old",
  "price": 299,
  "observationCount": 3
}
```

**Expected response (404):**
```json
{
  "success": false,
  "error": "Failed to calculate price consensus"
}
```

(404 means no observations exist yet - that's OK, we'll seed next)

### 4c: Test leaderboard endpoint

```bash
curl "http://localhost:3000/api/leaderboard?period=week&limit=10"
```

**Expected response (200):**
```json
{
  "leaderboard": [...],
  "period": "week",
  "updatedAt": "2026-02-26T03:45:00.000Z"
}
```

**Expected response (empty):**
```json
{
  "leaderboard": [],
  "period": "week",
  "updatedAt": "..."
}
```

(Empty is OK - we'll seed data next)

**Time:** 10 minutes

---

## Step 5: Seed Test Data (30 minutes)

### 5a: Create seed script

**File:** `/Users/desel/Documents/openaisle/scripts/seedTestData.ts`

**Create with this content:**
```typescript
/**
 * Seed test price observations for market readiness testing
 * 
 * Usage: npx convex run scripts/seedTestData.ts
 */

import { mutation } from "../convex/_generated/server";
import { v } from "convex/values";

export default async function seedTestData(ctx: any) {
  // Get first 5 products (should exist from seedProducts)
  const products = await ctx.db.query("products").take(5);
  
  if (products.length === 0) {
    console.log("❌ No products found. Run products.seedProducts first.");
    return;
  }

  // Get first 3 stores
  const stores = await ctx.db.query("stores").take(3);
  
  if (stores.length === 0) {
    console.log("❌ No stores found.");
    return;
  }

  console.log(`✓ Found ${products.length} products and ${stores.length} stores`);

  // Seed price observations
  let created = 0;
  const now = Date.now();

  for (const product of products) {
    for (const store of stores) {
      // Create 3 observations per product+store combo
      // Vary prices by ±5%
      const basePrice = 300 + Math.random() * 400; // $3-7
      
      for (let i = 0; i < 3; i++) {
        const variance = 0.95 + Math.random() * 0.1; // ±5%
        const priceCents = Math.round(basePrice * variance);
        
        // Add some photo verification to observations
        const hasPhoto = Math.random() > 0.5;
        
        await ctx.db.insert("priceObservations", {
          ownerKey: `seed-user-${i}`,
          storeId: store._id,
          productId: product._id,
          priceCents,
          priceBasis: "each",
          matchConfidence: "high",
          source: "scan",
          observedAt: now - Math.random() * 7 * 24 * 60 * 60 * 1000, // Last 7 days
          dataQualityFlags: hasPhoto ? ["photo_verified"] : [],
          confidenceScore: hasPhoto ? 0.85 : 0.65,
          observerReputationAtTime: 70 + Math.random() * 25, // 70-95
        });
        
        created++;
      }
    }
  }

  console.log(`✓ Created ${created} price observations`);
  return { success: true, created };
}
```

**Time:** 5 minutes

### 5b: Run the seed script

```bash
cd /Users/desel/Documents/openaisle
npx convex run scripts/seedTestData
```

**Expected output:**
```
✓ Found 5 products and 3 stores
✓ Created 45 price observations
```

**Time:** 2 minutes

### 5c: Re-test consensus endpoint

```bash
curl "http://localhost:3000/api/prices/confidence?productId=PRODUCT_ID&storeId=STORE_ID"
```

**Now should return:**
```json
{
  "success": true,
  "confidence": 0.75,
  "message": "3 observations, 1 photo verified, some high-rep scouts",
  "price": 310,
  "observationCount": 3
}
```

**Time:** 5 minutes

---

## Step 6: Wire UI Components (Optional for Now)

### 6a: Add confidence badge to market page

**File:** `app/market/page.tsx`

Find where prices are displayed. Add (rough example):
```tsx
import { ConfidenceBadge } from "@/components/ui/confidence-pill";

// Inside your price display component:
const [confidence, setConfidence] = useState<number | null>(null);

useEffect(() => {
  fetch(`/api/prices/confidence?productId=${productId}&storeId=${storeId}`)
    .then(r => r.json())
    .then(data => setConfidence(data.confidence));
}, [productId, storeId]);

// In JSX:
<div className="flex items-center gap-2">
  <span className="text-lg font-bold">${(price/100).toFixed(2)}</span>
  {confidence && <ConfidenceBadge confidence={confidence} />}
</div>
```

**Time:** 15 minutes (depends on market page structure)

---

## Verification Checklist

- [ ] `npm run build` passes (no errors)
- [ ] `npm run dev` starts successfully
- [ ] GET `/api/prices/confidence?productId=X&storeId=Y` returns 200
- [ ] GET `/api/leaderboard?period=week` returns 200
- [ ] Seed data created (45+ observations)
- [ ] Confidence score calculated (0-1 range)
- [ ] Market page loads (if UI wired)

---

## Expected Time Total

| Step | Time |
|------|------|
| 1. Fix exports | 1 min |
| 2. Codegen | 3 min |
| 3. Build | 5 min |
| 4. Test APIs | 10 min |
| 5. Seed data | 12 min |
| 6. Re-test | 5 min |
| **TOTAL** | **36 minutes** |

---

## If Anything Breaks

**"npm run build fails"**
- Check `convex/index.ts` line 12 has leaderboard export
- Run `npx convex codegen` again
- Look at error message for missing module/type

**"API returns 404/null"**
- Seed data may not have created observations
- Check: `curl http://localhost:3000/api/leaderboard`
- If empty, re-run seed script

**"Build succeeds but API fails at runtime"**
- Check `.env.local` has `NEXT_PUBLIC_CONVEX_URL`
- Check Convex auth is configured
- Look at console for actual error

---

## Success = You Now Have

✅ **Full consensus engine running**
- Calculates weighted median price
- Confidence scoring (0-1)
- Human-readable message

✅ **APIs responding**
- `/api/prices/confidence` — get confidence score
- `/api/leaderboard` — get top price scouts
- `/api/disputes` — file/list disputes  
- `/api/prices/evidence` — upload photos

✅ **Data flowing**
- priceObservations stored
- Confidence calculated
- Leaderboard populated

✅ **Ready for UI integration**
- Confidence badges can display
- Evidence upload can work
- Disputes can be filed

---

Run these steps in order. You'll have a working trust-first system in ~40 minutes. 🚀
