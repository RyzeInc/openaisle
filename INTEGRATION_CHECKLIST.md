# Integration Checklist: Trust-First System

**Status:** 5 subagent tasks completed, ~60% of integration remains  
**Estimated time to fully integrated:** 6-8 hours (1 dev)  
**Blocking items:** Export fixes, build/codegen, UI wiring

---

## ✅ COMPLETED (by subagents)

### Backend Code Generated
- ✅ `convex/priceConsensus.ts` — Consensus calculation logic
- ✅ `convex/priceEvidence.ts` — Evidence photo upload/retrieval
- ✅ `convex/disputes.ts` — Dispute creation/querying
- ✅ `convex/leaderboard.ts` — Top contributors query
- ✅ `app/api/prices/confidence/route.ts` — Confidence API endpoint
- ✅ `app/api/prices/evidence/route.ts` — Evidence upload API endpoint
- ✅ `app/api/disputes/route.ts` — Dispute CRUD API
- ✅ `app/api/leaderboard/route.ts` — Leaderboard API endpoint
- ✅ `components/ui/confidence-pill.tsx` — Confidence badge component (basic UI)

---

## ❌ STILL NEEDED: Module Exports & Declarations

### Priority 1: Fix Convex Exports (BLOCKING BUILD)

#### Issue 1.1: Leaderboard not exported
**File:** `convex/index.ts`  
**Status:** ❌ Missing export  
**Fix:**
```typescript
// Add this line to convex/index.ts
export * as leaderboard from "./leaderboard.js";
```
**Blocking:** `npm run build` will fail if Convex codegen runs without this  
**Time:** 2 minutes

#### Issue 1.2: Check other new exports exist
**Files to verify:**
- [ ] `convex/index.ts` has `export * as priceConsensus`? ✅ (found)
- [ ] `convex/index.ts` has `export * as priceEvidence`? ✅ (found)
- [ ] `convex/index.ts` has `export * as disputes`? ✅ (found)
- [ ] `convex/index.ts` has `export * as leaderboard`? ❌ MISSING

**Fix:** Add leaderboard export  
**Time:** 2 minutes

---

### Priority 2: Run Build & Codegen (BLOCKING FUNCTIONALITY)

#### Issue 2.1: Convex TypeScript generation
**Command:**
```bash
cd /Users/desel/Documents/openaisle
npm run convex codegen
# OR
npx convex codegen
```

**What it does:**
- Generates `convex/_generated/api.ts`
- Adds new exports: `api.priceConsensus`, `api.leaderboard`, etc.
- Enables TypeScript intellisense in API routes

**Blocking:** API routes can't compile without this  
**Time:** 2-3 minutes

#### Issue 2.2: Next.js build
**Command:**
```bash
npm run build
```

**What it does:**
- Type-checks all TypeScript
- Bundles Next.js
- Validates API routes can import Convex functions

**Expected issues:**
- If leaderboard not exported → Error: `Cannot find api.leaderboard`
- If API routes have typos → Compilation errors
- If Convex functions have issues → Type errors

**Time to fix issues:** 10-15 minutes

---

## ❌ STILL NEEDED: API Testing & Validation

### Priority 3: Test Each Endpoint (6-8 hours total, can parallelize)

#### Test 3.1: Consensus Calculation
**Endpoint:** `GET /api/prices/confidence?productId=X&storeId=Y`  
**Blocking:** Market page display

**Testing checklist:**
- [ ] Call with valid productId + storeId → returns 200 with confidence score
- [ ] Call with invalid productId → returns 400
- [ ] Call with storeId that has no prices → returns 404 or empty
- [ ] Call with multiple observations → confidence calculated correctly
- [ ] Weighted median calculation verified (not mean)
- [ ] Photo verification weight applied (+0.3x)
- [ ] Freshness decay applied (-0.01x per day)
- [ ] Observer rep multiplier applied

**Time to test:** 1 hour  
**Who:** Dev + manual testing

**Expected issue:** 
- Consensus formula may need tweaking based on seed data
- Missing priceObservations may return null → need fallback

---

#### Test 3.2: Evidence Upload
**Endpoint:** `POST /api/prices/evidence` (multipart form-data)  
**Blocking:** Photo verification flow

**Testing checklist:**
- [ ] Upload file (JPG/PNG) → stored in Convex storage
- [ ] evidencePhotoUrl generated + returned
- [ ] dataQualityFlags updated with "photo_verified"
- [ ] File size limit enforced (10MB)
- [ ] GET evidence photo URL works
- [ ] Handle multiple uploads (idempotent?)

**Time to test:** 1 hour  
**Who:** Dev + manual testing

**Expected issues:**
- Storage limits (Convex storage has 512MB free tier limit)
- File format validation (only JPG/PNG)
- URL generation failure

---

#### Test 3.3: Disputes
**Endpoint:** `POST /api/disputes` + `GET /api/disputes`  
**Blocking:** Dispute UI flow

**Testing checklist:**
- [ ] Create dispute → saved to observationDisputes
- [ ] Query disputes by product+store → returns all open disputes
- [ ] Discrepancy calculation correct (abs difference)
- [ ] Status transitions work (open → resolved)
- [ ] Duplicate disputes prevented

**Time to test:** 1 hour  
**Who:** Dev + manual testing

**Expected issues:**
- observationDisputes foreign key validation
- Race conditions if 2 disputes filed simultaneously

---

#### Test 3.4: Leaderboard
**Endpoint:** `GET /api/leaderboard?period=week&limit=10`  
**Blocking:** Leaderboard UI

**Testing checklist:**
- [ ] Query with period=week → returns last 7 days
- [ ] Aggregation correct (observations counted)
- [ ] Ranking calculated (rank 1-N)
- [ ] Streak data joined correctly
- [ ] Photo verified count accurate
- [ ] Corroborated count accurate
- [ ] Sorting by totalObservations DESC

**Time to test:** 1 hour  
**Who:** Dev + manual testing

**Expected issues:**
- Contributing data may be sparse (seed data doesn't have contributionLog entries)
- May need synthetic contribution data for testing

---

### Testing Subtotal: 4-5 hours

---

## ❌ STILL NEEDED: UI Integration (2-3 hours)

### Priority 4: Wire Confidence Badge into Market Page

**File:** `app/market/page.tsx` (or wherever prices display)  
**Blocking:** Users can't see confidence scores

**Changes needed:**
```tsx
// For each product price display:
import { ConfidenceBadge } from "@/components/prices/ConfidenceBadge";

// Fetch confidence score
const confidenceRes = await fetch(
  `/api/prices/confidence?productId=${productId}&storeId=${storeId}`
);
const { confidence, message } = await confidenceRes.json();

// Render badge next to price
<>
  <Price>{price}</Price>
  <ConfidenceBadge confidence={confidence} reason={message} />
</>
```

**Time to integrate:** 1-2 hours (depends on market page complexity)  
**Issues to watch:**
- API call on every page load (should cache)
- Mobile responsive (badge should fit)
- Loading state while fetching confidence

---

### Priority 5: Wire Evidence Upload into Price Submission

**File:** `app/scan/ScanTab.tsx` (after price lock)  
**Blocking:** Users can't upload photo verification

**Changes needed:**
```tsx
// After user locks price:
const uploadEvidence = async (file: File, observationId: string) => {
  const formData = new FormData();
  formData.append("observationId", observationId);
  formData.append("file", file);
  
  const res = await fetch("/api/prices/evidence", {
    method: "POST",
    body: formData,
  });
  
  return res.json();
};

// UI: Optional "Upload photo for verification?" prompt
// If user uploads: mark observation as photo_verified
```

**Time to integrate:** 1-1.5 hours  
**Issues to watch:**
- File picker on mobile (native camera vs gallery)
- Upload progress feedback
- Error handling (file too large, network error)

---

### Priority 6: Wire Disputes into Product Cards

**File:** `app/market/page.tsx` (on each product price)  
**Blocking:** Users can't report bad prices

**Changes needed:**
```tsx
// Show dispute count if exists
const disputesRes = await fetch(
  `/api/disputes?productId=${productId}&storeId=${storeId}`
);
const { disputes } = await disputesRes.json();

if (disputes.length > 0) {
  <DisputeWarning count={disputes.length} />
}

// Add "Report different price" button
<ReportButton 
  observationId={observationId}
  onClick={() => showDisputeModal(...)}
/>
```

**Time to integrate:** 1 hour  
**Issues to watch:**
- Dispute modal (form for user to enter actual price)
- Duplicate dispute prevention
- UX: Don't make "report" too prominent (discourages participation)

---

### Priority 7: Build Leaderboard Widget

**File:** `components/leaderboard/LeaderboardWidget.tsx` (NEW)  
**Blocking:** Users don't see rankings/gamification

**Component needed:**
```tsx
<LeaderboardWidget period="week" limit={10} />
```

**What it displays:**
- Rank badge (1-10)
- User name + avatar
- Observation count
- Weekly streak
- Photo verified count (if any)

**Time to build:** 1 hour  
**Issues to watch:**
- Scroll performance (lazy load if >100 users)
- Avatar image loading
- Responsive on mobile (3-column desktop, 1-column mobile)

---

### UI Integration Subtotal: 4-5.5 hours

---

## ⚠️ STILL NEEDED: Data Seeding (Critical for Testing)

**Problem:** APIs work, but there's no price data to consensus on  
**Solution:** Need seed script with realistic data

**What's needed:**
1. **Seed priceObservations** (sample prices for each product/store combo)
   - Each product × store should have 2-3 observations
   - Vary prices slightly (simulate real market variation)
   - Add some with photo evidence (`dataQualityFlags: ["photo_verified"]`)
   - Set observerReputationAtTime to realistic values (50-95)

2. **Seed priceFlags** (optional, for moderation testing)
   - Some disputed observations
   - Some flagged as anomalous

3. **Seed contributionLog** (so leaderboard has data)
   - Create entries for each observation (type: "price_scan")
   - Link to users who submitted

**Expected result:**
- Market page shows confidence badges (87% confident, 3 corroborations, etc.)
- Leaderboard shows top 10 users
- Can test dispute workflow end-to-end

**Time to create seed script:** 2-3 hours  
**OR:** Run existing `seedProducts` mutation + manually insert priceObservations

---

## ❌ STILL NEEDED: Deploy & Configuration

### Priority 8: Environment & Secrets
**Checklist:**
- [ ] `NEXT_PUBLIC_CONVEX_URL` set in `.env.local`
- [ ] `ADMIN_CONVEX_URL` set in `.env.local` (if using separate key)
- [ ] Convex auth configured (Clerk integration)
- [ ] Storage bucket configured (for image uploads)

**Time:** 10 minutes

---

### Priority 9: Deploy to Production
**Steps:**
```bash
# 1. Local testing
npm run dev

# 2. Build production bundle
npm run build

# 3. Push to Convex
npx convex push  # or automatic via CI/CD

# 4. Deploy to Vercel/hosting
vercel deploy
```

**Time:** 10 minutes (assuming no errors)  
**Risks:**
- Build fails if imports broken
- Convex deployment fails if schema errors
- API calls fail if environment variables missing

---

## 📋 COMPLETE INTEGRATION WORK BREAKDOWN

| Task | Time | Owner | Blocking |
|------|------|-------|----------|
| **Exports & Config** | | | |
| Add leaderboard export | 5 min | Dev | 🔴 YES |
| Run convex codegen | 3 min | Dev | 🔴 YES |
| Run npm build | 3 min | Dev | 🔴 YES |
| **API Testing** | | | |
| Test consensus endpoint | 1 h | Dev | 🔴 YES |
| Test evidence upload | 1 h | Dev | 🟡 PARTIAL |
| Test disputes CRUD | 1 h | Dev | 🔴 YES |
| Test leaderboard query | 1 h | Dev | 🟡 PARTIAL |
| **UI Integration** | | | |
| Wire confidence badge | 1.5 h | Dev | 🟡 PARTIAL |
| Wire evidence upload | 1.5 h | Dev | 🟡 PARTIAL |
| Wire disputes display | 1 h | Dev | 🟡 PARTIAL |
| Build leaderboard widget | 1 h | Dev | 🟡 PARTIAL |
| **Data & Testing** | | | |
| Seed test data | 2 h | Dev | 🟡 PARTIAL |
| Manual E2E testing | 1 h | QA/Dev | 🟡 PARTIAL |
| **Deployment** | | | |
| Env config | 10 min | Dev | 🟡 PARTIAL |
| Deploy to staging | 10 min | Dev | 🟡 PARTIAL |
| **TOTAL** | **16-18 hours** | | |

---

## 🎯 CRITICAL PATH (Minimum to Functional)

**These block EVERYTHING:**
1. ✅ Fix leaderboard export (5 min)
2. ✅ Run convex codegen (3 min)
3. ✅ Run npm build (3 min)
4. ⏳ Test consensus endpoint (1 h)
5. ⏳ Test disputes endpoint (1 h)
6. ⏳ Seed test data (2 h)
7. ⏳ Wire confidence badge into market page (1.5 h)

**Critical path total: 6.5 hours**

After this, app will:
- ✅ Show confidence scores on market page
- ✅ Allow users to submit prices with photo evidence
- ✅ Calculate consensus correctly
- ✅ Calculate confidence scores
- ✅ Have leaderboard (query works, just needs UI)
- ⚠️ Disputes API works but not displayed (secondary)

---

## NICE TO HAVE (Can ship later)

- [ ] Dispute display on product cards
- [ ] Leaderboard widget UI
- [ ] Evidence photo display
- [ ] Notification on price corroboration
- [ ] Advanced confidence breakdown tooltip

---

## Risk Assessment

### High Risk
- **Build fails after codegen** — If Convex functions have type errors
  - Mitigation: Validate each .ts file syntax before building
  - Time to recover: 30 min - 1 hour

- **API calls timeout** — If database queries too slow
  - Mitigation: Check Convex indexes on priceObservations
  - Time to recover: 15 min (add index)

### Medium Risk
- **Missing seed data** — Consensus with 0 observations crashes
  - Mitigation: Add error handling (return null, not error)
  - Time to recover: 30 min

- **Storage limits exceeded** — Evidence photos fill up bucket
  - Mitigation: Limit file size, cleanup old photos
  - Time to recover: 1 hour (implement cleanup)

### Low Risk
- **UI component sizing** — Confidence badge breaks layout
  - Mitigation: Use existing component library (Tailwind)
  - Time to recover: 15 min

---

## Execution Plan (Next Steps)

### Immediate (Next 15 minutes)
1. Add leaderboard export to `convex/index.ts`
2. Run `npm run convex codegen`
3. Run `npm run build` and fix any errors

### Hour 1-2
1. Test consensus endpoint (`/api/prices/confidence`)
2. Check for null/error handling
3. Fix any issues

### Hour 3-4
1. Create seed data script
2. Insert test prices into database
3. Verify consensus calculation works

### Hour 5-6
1. Wire confidence badge into market page
2. Manual testing on browser
3. Iterate on UX (sizing, placement, colors)

### Hour 7-8
1. Wire disputes + leaderboard (secondary)
2. Polish UI
3. Deploy to staging

---

## Files to Touch

```
✅ DONE by subagents:
  convex/priceConsensus.ts
  convex/priceEvidence.ts
  convex/disputes.ts
  convex/leaderboard.ts
  app/api/prices/confidence/route.ts
  app/api/prices/evidence/route.ts
  app/api/disputes/route.ts
  app/api/leaderboard/route.ts
  components/ui/confidence-pill.tsx

❌ NEED TO MODIFY:
  convex/index.ts (add leaderboard export)
  app/market/page.tsx (wire confidence badge)
  app/scan/ScanTab.tsx (wire evidence upload)
  (possibly create new leaderboard widget component)

❌ NEED TO CREATE:
  scripts/seedTestData.ts (populate test prices)
  components/leaderboard/LeaderboardWidget.tsx (if not existing)
```

---

## Success Criteria

**Done when:**
1. ✅ `npm run build` passes
2. ✅ Market page shows confidence badges next to prices
3. ✅ Confidence badge color changes by score (red/yellow/green)
4. ✅ Can upload evidence photo for a price
5. ✅ Can file a dispute on a price
6. ✅ Leaderboard API returns top 10 users
7. ✅ All APIs tested with real/seed data
8. ✅ No TypeScript errors
9. ✅ Deployed to staging
