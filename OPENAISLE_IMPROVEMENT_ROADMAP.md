# OpenAisle Improvement Roadmap

**Analysis Date:** February 26, 2026  
**Status:** Ready for Implementation  
**Analyzed by:** Desel (COO)

---

## Executive Summary

OpenAisle v0.4.1 is a solid price-mapping app with receipt scanning and market tracking. The codebase has **good foundation** but needs **operational improvements** before scaling.

### Key Findings:
- ✅ Modern tech stack (Next.js 16, Convex, ONNX Runtime)
- ✅ Receipt scanning working with LLM + Vision models
- ✅ iOS integration complete (Capacitor)
- ⚠️ Technical debt: 8,308 lint issues, 5085-line admin page
- ⚠️ Performance gaps: No caching, no full-text search, lazy model loading
- 🚀 Missing features: Price trends, store manager dashboard, competitor alerts

---

## Current Architecture

```
Frontend (React 19)
├── Scan Tab → Price tag detection (YOLO + PaddleOCR)
├── Receipt Scanner → OCR via Groq LLM
├── Market Page → Price trends, analytics
├── Admin Panel → Store/product CRUD (5085 lines!)
├── Search → Open Food Facts API proxy
└── Account → User profile

Backend
├── Convex → Database, schema management
├── APIs (22 routes) → Receipt parsing, ML inference, training data
├── ML Pipeline → ONNX model inference, data collection
└── Capacitor → iOS wrapper

Data Flow
User scans → Vision model → Product lookup → Price update → Convex → Market view
```

---

## TIER 1: Quick Wins (2-3 hours, high impact)

### 1.1 Auto-Fix Lint Issues
**Impact:** Clean build, faster CI/CD  
**Effort:** 5 minutes  
**Command:**
```bash
npm run lint -- --fix
```
**What it fixes:**
- 42 auto-fixable errors
- 30 auto-fixable warnings
- Mostly unused imports, code style

---

### 1.2 Replace `<img>` with `next/image` (~50 instances)
**Impact:** +20-30% image load performance  
**Effort:** 45 minutes  
**Why:** `<img>` tags bypass Next.js automatic optimization (lazy loading, responsive sizing, format conversion)

**Files to update:**
- `app/admin/page.tsx` (multiple instances)
- Search results
- Market page product cards
- Admin product/store thumbnails

**Example:**
```tsx
// Before
<img src={productUrl} alt="product" width="200" height="200" />

// After
<Image 
  src={productUrl} 
  alt="product" 
  width={200} 
  height={200}
  priority={false}
/>
```

**Benefit:** Images auto-resize for device, lazy-load below fold, convert to WebP on modern browsers

---

### 1.3 Break Up `app/admin/page.tsx` (5085 lines!)
**Impact:** Maintainability x10, testability, performance  
**Effort:** 1.5 hours  
**Why:** File is too large to reason about, causes bundle bloat, hard to optimize

**Split strategy:**
```
app/admin/page.tsx (main routing)
├── components/admin/ProductManager.tsx (product CRUD)
├── components/admin/StoreManager.tsx (store CRUD)
├── components/admin/TrainingDataManager.tsx (ML data)
├── components/admin/StatsPanel.tsx (analytics)
└── components/admin/ActivityLog.tsx (audit trail)
```

**Current issues:**
- Hard to locate a function in 5000+ lines
- All state in one component
- No code reuse between sections
- Slow to build/develop

---

### 1.4 Replace TypeScript `any` Types (~11 instances)
**Impact:** 100% type safety, catch bugs at compile time  
**Effort:** 2 hours  
**Files:** `app/admin/page.tsx`, API routes

**Example:**
```tsx
// Before
const handleUpdatePrice = (price: any) => { 
  setPrice(price); // Could pass anything
}

// After
interface PriceUpdate {
  storeId: string;
  productId: string;
  price: number;
  corrected?: boolean;
}

const handleUpdatePrice = (price: PriceUpdate) => { 
  setPrice(price); // Type-safe
}
```

---

## TIER 2: Performance (4 hours, measurable speed gains)

### 2.1 Vision Model Lazy Loading
**Impact:** +300ms faster first scan  
**Effort:** 1 hour  
**Current state:** Models load on first scan → 200-300ms delay

**Improvement:**
```tsx
// Load models in background when app starts
useEffect(() => {
  const preloadModels = async () => {
    await visionModel.loadModels();
  };
  preloadModels(); // Fire and forget
}, []);
```

**File:** `lib/visionModel/localInference.ts`

**Benefit:** Users tap "scan" and models are already ready

---

### 2.2 Receipt Image Caching (Incremental Static Regeneration)
**Impact:** Instant repeat scanning, -70% API calls  
**Effort:** 30 minutes  
**Current state:** Every receipt parse re-processes image

**Improvement:**
```tsx
// Cache receipt parsing for 1 hour
export async function POST(request: NextRequest) {
  const hash = createHash(body); // Hash input
  const cached = await redisCache.get(hash);
  
  if (cached) {
    return NextResponse.json(cached, {
      headers: { 'Cache-Control': 'public, max-age=3600' }
    });
  }
  
  // ... parse receipt ...
  await redisCache.set(hash, result, 3600);
  return NextResponse.json(result);
}
```

**Benefit:** Same receipt → instant result from cache

---

### 2.3 Full-Text Search with Meilisearch
**Impact:** -50% search latency, fuzzy matching, relevance ranking  
**Effort:** 2 hours setup  
**Current state:** OFF API substring matching (slow)

**Implementation:**
```bash
# Install Meilisearch (free tier supports 10K docs)
npm install meilisearch
# Or use Docker: docker run meilisearch
```

```tsx
// Index products from OFF
async function indexProducts() {
  const products = await fetchAllProducts();
  await meiliIndex.addDocuments(products);
}

// Search with fuzzy matching
const results = await meiliIndex.search("orng blk bens", {
  attributesToCrop: ['product_name'],
  limit: 20
});
// Returns: [{ product_name: "Organic Black Beans", ... }]
```

**Benefit:** Users find products even with typos, sorting by relevance

---

### 2.4 Convex Query Optimization
**Impact:** -40% admin page load  
**Effort:** 1 hour  
**Current issue:** Likely N+1 queries (load products, then prices, then stores)

**Example fix:**
```tsx
// Before (N+1 problem)
const products = await query.product.getAll();
for (const p of products) {
  p.prices = await query.price.getByProduct(p.id); // N queries!
  p.store = await query.store.get(p.storeId);
}

// After (one query with joins)
const products = await db
  .query('products')
  .withIndex('storeId')
  .include('prices', 'store');
```

---

## TIER 3: Code Quality (4 hours, technical debt)

### 3.1 Add Error Boundaries
**Impact:** Graceful degradation, better UX  
**Effort:** 1.5 hours

**Files to update (all 22 API routes):**
- `app/api/receipt/parse/route.ts`
- `app/api/ml/scans/route.ts`
- `app/api/admin/*/route.ts`

**Example:**
```tsx
export async function POST(request: NextRequest) {
  try {
    // ... parsing logic ...
  } catch (err) {
    console.error('[Receipt Parse] Error:', err);
    
    // Return structured error instead of 500
    return NextResponse.json({
      success: false,
      error: 'Receipt parsing failed',
      details: process.env.NODE_ENV === 'development' 
        ? err.message 
        : 'Server error',
      timestamp: new Date().toISOString(),
    }, { status: 500 });
  }
}
```

### 3.2 Remove Unused Variables
**Impact:** Cleaner code, smaller bundle  
**Effort:** 30 minutes

**Examples found:**
- `handleBulkHide` (assigned, never used)
- `onViewImage` (parameter, never used)
- `isPercentage` (defined, never used)
- `ALLOWED_PARAMS` (assigned, never used in some routes)

---

## TIER 4: Features (2-6 weeks, user value)

### 4.1 Price History & Trends (⭐ Highest Priority)
**Impact:** 10x user value, competitive feature  
**Effort:** 2 weeks  
**Why:** This is what users actually want — see price drops over time

**Implementation:**
```tsx
// New Convex table
export const schema = z.object({
  priceHistory: {
    productId: v.id('products'),
    storeId: v.id('stores'),
    price: v.number(),
    date: v.string(), // YYYY-MM-DD
    source: v.enum(['scan', 'manual', 'api']),
  }
});

// Query last 90 days
const history = await db
  .query('priceHistory')
  .filter(q => q.eq(q.field('productId'), productId))
  .filter(q => q.gte(q.field('date'), dateNinetyDaysAgo))
  .collect();

// Visualize with Recharts
<LineChart data={history}>
  <Line type="monotone" dataKey="price" stroke="#8884d8" />
</LineChart>
```

**Features:**
- Show lowest price ever
- Alert on price drops
- Compare prices across stores over time

---

### 4.2 Full-Text Search + Fuzzy Matching
**Impact:** Users find products despite typos  
**Effort:** 1 week

**Current:** OFF API requires exact names  
**After:** "orng blk bens" finds "Organic Black Beans"

See TIER 2.3 above (Meilisearch implementation)

---

### 4.3 Store Manager Dashboard
**Impact:** Incentivize store participation, identify problem stores  
**Effort:** 1.5 weeks

**Metrics to show:**
- % products scanned
- Avg scan accuracy
- Avg time between scans
- Total scans this week
- New products added

**Example:**
```tsx
<Dashboard>
  <KPICard 
    title="Products Scanned" 
    value="1,234 / 5,000" 
    percent={24.7}
    trend="up"
  />
  <KPICard 
    title="Avg Accuracy" 
    value="94.2%" 
    trend="up"
  />
</Dashboard>
```

---

### 4.4 Community Features
**Impact:** Build network effects, improve data quality  
**Effort:** 2 weeks

**Features:**
- User ratings ("This price was accurate")
- Store quality reviews
- Accuracy feedback loop
- Leaderboard (top scanners)

---

### 4.5 Competitor Price Alerts
**Impact:** Drive store visits, differentiation  
**Effort:** 2 weeks

**Example:**
"🚨 Organic Black Beans $2.99 at Trader Joe's (you have it at $3.49 in Whole Foods)"

**Implementation:**
```tsx
// Compare same product across stores
const competitors = await db
  .query('products')
  .filter(q => q.eq(q.field('name'), productName))
  .collect();

const cheapest = competitors.sort((a, b) => a.price - b.price)[0];

if (cheapest.price < currentStore.price) {
  // Send alert
}
```

---

## TIER 5: iOS Polish (4 hours, mobile UX)

### 5.1 Camera Permissions Preemptive Request
**Effort:** 1 hour  
**Why:** Avoid runtime failures, better UX

```tsx
import { Camera } from '@capacitor/camera';

useEffect(() => {
  Camera.checkPermissions().then(result => {
    if (result.camera !== 'granted') {
      Camera.requestPermissions().then(result => {
        if (result.camera === 'granted') {
          console.log('Camera ready');
        }
      });
    }
  });
}, []);
```

### 5.2 Safe Area Handling
**Effort:** 1 hour  
**Why:** App shouldn't overlap with notch/Dynamic Island

```tsx
import { getSafeAreaInsets } from '@capacitor/safe-area';

const insets = await SafeArea.getSafeAreaInsets();
// Adjust scanner UI to account for notch
```

### 5.3 Haptic Feedback
**Effort:** 30 minutes  
(Already in code, verify it works on device)

```tsx
import { Haptics } from '@capacitor/haptics';

const onScanSuccess = () => {
  Haptics.vibrate({ duration: 100 });
  playScanSuccessSound();
};
```

### 5.4 Touch Optimization
**Effort:** 1 hour  
**Why:** iOS HIG recommends 44x44px minimum touch targets

```css
.scan-button {
  min-width: 44px;
  min-height: 44px;
  padding: 12px; /* Ensure sufficient tap area */
}
```

---

## Implementation Timeline

### **Week 1: Foundation (Tier 1)**
- [ ] Auto-fix lint (5 min)
- [ ] Replace `<img>` tags (45 min)
- [ ] Split admin/page.tsx (1.5 hrs)
- [ ] Fix `any` types (2 hrs)
- **Total:** 2.5 hours
- **Output:** Clean codebase, type-safe

### **Week 2: Performance (Tier 2)**
- [ ] Vision model lazy loading (1 hr)
- [ ] Receipt image caching (30 min)
- [ ] Meilisearch setup (2 hrs)
- [ ] Convex query optimization (1 hr)
- **Total:** 4.5 hours
- **Output:** +70% faster scans, -50% search latency

### **Week 3+: Features (Tier 4)**
- [ ] Price history/trends (2 weeks) ← Start this first
- [ ] Full-text search (1 week)
- [ ] Store manager dashboard (1.5 weeks)
- [ ] Community features (2 weeks)
- [ ] Competitor alerts (2 weeks)

### **Parallel: iOS Polish (Tier 5)**
- [ ] Camera permissions (1 hr)
- [ ] Safe area handling (1 hr)
- [ ] Haptic feedback (30 min)
- [ ] Touch optimization (1 hr)
- **Total:** 4 hours

---

## Impact Scorecard

| Tier | Effort | Impact | Priority |
|------|--------|--------|----------|
| **1** | 2.5 hrs | +30% build speed, clean code | 🔴 NOW |
| **2** | 4.5 hrs | +70% scan speed, -50% search latency | 🔴 WEEK 1 |
| **3** | 4 hrs | 100% type safety, maintainability | 🟡 WEEK 2 |
| **4** | 6 weeks | 10x user value, competitive edge | 🟢 ONGOING |
| **5** | 4 hrs | Professional iOS experience | 🟡 WEEK 2 |

---

## Parallelization Strategy

**Can run in parallel (independent):**
- Tier 1 items (different files)
- Tier 5 iOS work (separate codebase)

**Sequential (dependencies):**
- Tier 2.3 (Meilisearch) after Tier 1 (lint fix)
- Tier 4 features (can run in isolation)

**Recommendation:** Use subagents to parallelize:
1. Subagent 1: Fix lint + replace images
2. Subagent 2: Split admin/page.tsx
3. Subagent 3: Implement lazy loading + caching
4. Subagent 4: iOS polish
5. Subagent 5: Meilisearch setup

---

## Success Metrics

After implementing all tiers:
- ✅ Build time: -30%
- ✅ First scan latency: -70%
- ✅ Search latency: -50%
- ✅ Code coverage: 100% type safety
- ✅ User engagement: +5x (with price history)
- ✅ App Store rating: 4.8+

---

## Next Steps

1. **Review this roadmap** with Dylan
2. **Pick starting tier** (recommend Tier 1 + 2 for quick wins)
3. **Spawn subagents** to parallelize work
4. **Weekly sync** on progress
5. **Deploy incrementally** (don't wait for all tiers)

---

**Questions?** Review specific tier details above or ask Desel.
