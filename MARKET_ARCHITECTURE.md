# OpenAisle Market Architecture

> **The Definitive Blueprint for Price Intelligence Infrastructure**
>
> This document establishes the conceptual framework and implementation roadmap for treating grocery price data with the rigor of financial market infrastructure.

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [The Core Insight](#the-core-insight)
3. [The Complete Market Ecosystem Map](#the-complete-market-ecosystem-map)
4. [Schema Foundation (Phase 0)](#phase-0-schema-foundation)
5. [Substitution Intelligence (Phase 1)](#phase-1-substitution-intelligence)
6. [Confidence & Liquidity Scoring (Phase 2)](#phase-2-confidence--liquidity-scoring)
7. [Store Microstructure (Phase 3)](#phase-3-store-microstructure)
8. [Regional Market Indices (Phase 4)](#phase-4-regional-market-indices)
9. [Synthetic Instruments (Phase 5)](#phase-5-synthetic-instruments)
10. [Implementation Sequence](#implementation-sequence)

---

## Executive Summary

OpenAisle is not a "price comparison app." It is **informational infrastructure for a market**—the same role Bloomberg Terminals, exchanges, and indices play for financial markets. 

This document translates sophisticated financial market concepts into the grocery domain:

| Financial Concept | Grocery Analog | OpenAisle Implementation |
|---|---|---|
| Stock (ticker) | Product at store | `priceObservations` |
| Exchange | Store | `stores` + microstructure metrics |
| Trade/Quote | Price observation | SKU-Store-Timestamp triple |
| Sector/ETF | Category | `productCategories` + category indices |
| Index Fund | Canonical concept | `catalogItems` |
| Liquidity | Data freshness/coverage | Confidence scoring |
| Pairs Trading | Substitution | Substitution clusters |
| Market Index | Regional basket | Computed indices |

---

## The Core Insight

### The Atomic Unit: SKU-Store-Timestamp Triple

Every price observation is not just "milk costs $4.99" but:

```
fairlife_chocolate_2%_milk_52oz @ Walmart_#1234 @ 2026-02-05_14:30
```

With metadata:
```typescript
{
  item_id: "products/abc123",     // The security
  store_id: "stores/xyz789",      // The exchange
  timestamp: 1738764600000,       // Trade time
  shelf_price: 499,               // Display price (cents)
  unit_price: 9.6,                // ¢/oz (normalized)
  promotion_flag: false,
  observer_id: "user_456",
  confidence_score: 0.92,         // NEW: Computed quality metric
  corroboration_count: 3,         // NEW: Independent confirmations
  freshness_hours: 2.5            // NEW: Time since observation
}
```

### Why This Matters

1. **Atomic data enables aggregation**: Roll up to brand indices, category ETFs, regional benchmarks
2. **Store-as-exchange enables microstructure analysis**: Each venue has different pricing behavior
3. **Confidence scoring enables trust**: Weight data by quality, not just recency
4. **Substitution clusters enable intelligence**: Not just "what's cheapest" but "what's equivalent"

---

## The Complete Market Ecosystem Map

### Visual Architecture (Data Flow)

```
┌────────────────────────────────────────────────────────────────────────────┐
│                        LEVEL 7: SYNTHETIC INSTRUMENTS                       │
│                                                                            │
│   • OpenAisle Grocery Price Index (OGPI)                                   │
│   • Essential Staples Index                                                │
│   • Value Basket Index                                                     │
│   • Personal Inflation Beta                                                │
│                                                                            │
└───────────────────────────────────▲────────────────────────────────────────┘
                                    │
                          Aggregation / Weighting
                                    │
┌───────────────────────────────────┴────────────────────────────────────────┐
│                        LEVEL 6: MARKET INDICES                              │
│                                                                            │
│   • Category Index (Milk Inflation Index)                                  │
│   • Brand Index (fairlife Price Index)                                     │
│   • Store Index (Publix Dairy Premium)                                     │
│   • Regional Index (Orlando Metro Grocery CPI)                             │
│   • User Basket ETF (My Weekly Groceries)                                  │
│                                                                            │
└───────────────────────────────────▲────────────────────────────────────────┘
                                    │
                          Cross-Dimension Synthesis
                                    │
┌───────────────────────────────────┴────────────────────────────────────────┐
│                   LEVEL 5: BEHAVIORAL / RELATIONAL LAYER                    │
│                                                                            │
│   • Substitution Clusters (fairlife ↔ store-brand ultra-filtered)          │
│   • Cross-Category Switching (dairy milk ↔ oat milk)                       │
│   • Price Elasticity Signals                                               │
│   • Correlation Networks (when X rises, Y follows)                         │
│                                                                            │
└───────────────────────────────────▲────────────────────────────────────────┘
                                    │
                          Co-movement Analysis + User Choice Data
                                    │
┌───────────────────────────────────┴────────────────────────────────────────┐
│                   LEVEL 4: MARKET MICROSTRUCTURE LAYER                      │
│                                                                            │
│   Store-as-Exchange Analysis:                                              │
│   • Exchange Types: Premium (Whole Foods), Volatile (Kroger), OTC (Aldi)   │
│   • Price Update Frequency                                                 │
│   • Promotion Volatility                                                   │
│   • Data Liquidity (observation density)                                   │
│   • Spread vs Market (consistently high/low)                               │
│                                                                            │
│   Geographic Markets:                                                      │
│   • Metro regions, urban/suburban/rural                                    │
│   • Food desert detection                                                  │
│                                                                            │
│   Temporal Patterns:                                                       │
│   • Weekly ad cycles                                                       │
│   • Markdown schedules                                                     │
│   • Seasonal effects                                                       │
│                                                                            │
│   Confidence/Liquidity:                                                    │
│   • Observation count                                                      │
│   • Freshness decay                                                        │
│   • Corroboration score                                                    │
│   • Observer reputation                                                    │
│                                                                            │
└───────────────────────────────────▲────────────────────────────────────────┘
                                    │
                          Price Discovery Context + Signal Quality
                                    │
┌───────────────────────────────────┴────────────────────────────────────────┐
│                   LEVEL 3: ECONOMIC NORMALIZATION LAYER                     │
│                                                                            │
│   • Unit Normalization ($/oz, $/lb, $/serving, $/100ct)                    │
│   • Pack Size Adjustments (multipack → unit economics)                     │
│   • Shrinkflation Detection (same price, smaller package)                  │
│   • Effective Price (after promotion normalization)                        │
│   • Range-weight handling (9-14 oz bags → midpoint calc)                   │
│                                                                            │
└───────────────────────────────────▲────────────────────────────────────────┘
                                    │
                          Comparable Economics + Temporal Comparability
                                    │
┌───────────────────────────────────┴────────────────────────────────────────┐
│                   LEVEL 2: PRODUCT IDENTITY LAYER                           │
│                                                                            │
│   ┌─ Market (productType: food | beauty | petfood | products)              │
│   │                                                                        │
│   └─ Department                                                            │
│       └─ Category (productCategories, depth=0)                             │
│           └─ Subcategory (productCategories, depth=1)                      │
│               └─ Sub-subcategory (productCategories, depth=2)              │
│                   └─ Canonical Concept (catalogItems)                      │
│                       └─ Individual SKUs (products, linked via             │
│                          productCatalogLinks)                              │
│                                                                            │
│   Example:                                                                 │
│   food > Dairy > Milk > Chocolate Milk > "Chocolate Milk, 52oz" >          │
│       [fairlife 52oz, Horizon 52oz, Publix 52oz, Great Value 52oz]         │
│                                                                            │
└───────────────────────────────────▲────────────────────────────────────────┘
                                    │
                          Canonical Identity + Metadata/Attributes
                                    │
┌───────────────────────────────────┴────────────────────────────────────────┐
│                   LEVEL 1: RAW DATA / PRIMITIVE INPUTS                      │
│                                                                            │
│   • Barcode scan (UPC)                                                     │
│   • Shelf price OCR                                                        │
│   • Pack size text                                                         │
│   • Timestamp                                                              │
│   • Store + GPS location                                                   │
│   • Photo evidence                                                         │
│   • Observer identity                                                      │
│                                                                            │
└────────────────────────────────────────────────────────────────────────────┘
```

---

## Phase 0: Schema Foundation

**Priority: CRITICAL**
**Timeline: Must complete before all other phases**
**Goal: Ensure schema supports all analytical layers without breaking changes**

### Current Schema Assessment

#### ✅ Already Solid
- `products` table with UPC, brand, categories, productType
- `stores` + `storeChains` hierarchy
- `priceObservations` with full metadata (priceCents, unitPriceCents, priceBasis, promotions)
- `catalogItems` for canonical concepts
- `productCatalogLinks` for UPC→concept mapping
- `productCategories` for taxonomy hierarchy

#### ❌ Missing for Full Architecture

### 0.1 Confidence & Quality Fields on `priceObservations`

```typescript
// ADD to priceObservations schema
confidenceScore: v.optional(v.number()),      // 0-1 computed score
corroborationCount: v.optional(v.number()),   // # of independent confirmations
observerReputationAtTime: v.optional(v.number()), // snapshot of observer's rep
dataQualityFlags: v.optional(v.array(v.string())), // ["photo_verified", "ocr_high_conf", etc]
```

### 0.2 Observer Reputation on `userStats`

```typescript
// ADD to userStats schema
priceAccuracyScore: v.optional(v.number()),   // 0-1, based on corroboration history
totalObservations: v.optional(v.number()),
corroboratedObservations: v.optional(v.number()),
disputedObservations: v.optional(v.number()),
```

### 0.3 Store Microstructure Table (NEW)

```typescript
storeMicrostructure: defineTable({
  storeId: v.id("stores"),
  
  // Pricing behavior classification
  pricingTier: v.optional(v.union(
    v.literal("premium"),      // Whole Foods, specialty
    v.literal("mainstream"),   // Publix, Kroger
    v.literal("value"),        // Walmart, Target
    v.literal("discount")      // Aldi, Lidl, Dollar stores
  )),
  
  // Observed behavior metrics (computed periodically)
  avgPriceVsMarket: v.optional(v.number()),        // +0.08 = 8% above market
  priceVolatility: v.optional(v.number()),         // stddev of price changes
  promotionFrequency: v.optional(v.number()),      // promos per week
  promotionDepth: v.optional(v.number()),          // avg % off during promo
  
  // Data quality metrics
  observationCount: v.optional(v.number()),        // total observations
  avgObservationAge: v.optional(v.number()),       // hours
  coverageScore: v.optional(v.number()),           // % of common items with data
  
  // Temporal patterns
  adCycleDay: v.optional(v.string()),              // "wednesday", "sunday"
  markdownPatterns: v.optional(v.string()),        // JSON of time-of-day patterns
  
  computedAt: v.number(),
})
  .index("by_store", ["storeId"])
  .index("by_tier", ["pricingTier"]),
```

### 0.4 Substitution Clusters Table (NEW)

```typescript
substitutionClusters: defineTable({
  name: v.string(),                    // "Ultra-Filtered Chocolate Milk ~52oz"
  categoryId: v.optional(v.id("productCategories")),
  
  // Cluster type
  clusterType: v.union(
    v.literal("direct"),       // Same product, different brands (fairlife ↔ Horizon)
    v.literal("cross_brand"),  // Same category, different tiers (name brand ↔ store brand)
    v.literal("cross_category") // Different categories (dairy milk ↔ oat milk)
  ),
  
  // Size/unit constraints for cluster membership
  sizeMin: v.optional(v.number()),
  sizeMax: v.optional(v.number()),
  sizeUnit: v.optional(v.string()),
  
  // Quality tier (for cross_brand clusters)
  qualityTier: v.optional(v.union(
    v.literal("premium"),
    v.literal("standard"),
    v.literal("value")
  )),
  
  // Metadata
  keywords: v.optional(v.array(v.string())),
  isActive: v.boolean(),
  createdAt: v.number(),
  updatedAt: v.number(),
})
  .index("by_category", ["categoryId"])
  .index("by_type", ["clusterType"]),

substitutionClusterMembers: defineTable({
  clusterId: v.id("substitutionClusters"),
  
  // Can be a specific product OR a catalog item
  productId: v.optional(v.id("products")),
  catalogItemId: v.optional(v.id("catalogItems")),
  
  // Membership metadata
  isPrimary: v.boolean(),              // The "reference" item in cluster
  qualityScore: v.optional(v.number()), // 0-1 quality rating within cluster
  pricePositionHint: v.optional(v.union(
    v.literal("premium"),
    v.literal("mid"),
    v.literal("value")
  )),
  
  // Correlation data (computed)
  priceCorrelation: v.optional(v.number()), // How closely prices move together
  
  createdAt: v.number(),
})
  .index("by_cluster", ["clusterId"])
  .index("by_product", ["productId"])
  .index("by_catalog", ["catalogItemId"]),
```

### 0.5 Market Regions Table (NEW)

```typescript
marketRegions: defineTable({
  name: v.string(),                    // "Orlando Metro"
  slug: v.string(),                    // "orlando-metro"
  
  // Geographic definition
  regionType: v.union(
    v.literal("metro"),        // Metropolitan Statistical Area
    v.literal("state"),
    v.literal("zipCluster"),   // Group of zip codes
    v.literal("custom")
  ),
  
  // Boundary definition (simplified)
  centerLat: v.optional(v.number()),
  centerLng: v.optional(v.number()),
  radiusMiles: v.optional(v.number()),
  
  // Or explicit boundaries
  zipCodes: v.optional(v.array(v.string())),
  stateCode: v.optional(v.string()),
  
  // Metadata
  population: v.optional(v.number()),
  isActive: v.boolean(),
  createdAt: v.number(),
})
  .index("by_slug", ["slug"])
  .index("by_type", ["regionType"]),
```

### 0.6 Price Indices Table (NEW)

```typescript
priceIndices: defineTable({
  // Index identity
  name: v.string(),                    // "Orlando Metro Dairy Index"
  slug: v.string(),                    // "orlando-metro-dairy"
  
  indexType: v.union(
    v.literal("category"),     // All items in a category
    v.literal("brand"),        // All items from a brand
    v.literal("store"),        // All items at a store
    v.literal("region"),       // All items in a region
    v.literal("basket"),       // User-defined basket
    v.literal("benchmark")     // Computed benchmark (OGPI, etc)
  ),
  
  // Scope filters
  categoryId: v.optional(v.id("productCategories")),
  brandName: v.optional(v.string()),
  storeId: v.optional(v.id("stores")),
  chainId: v.optional(v.id("storeChains")),
  regionId: v.optional(v.id("marketRegions")),
  basketId: v.optional(v.id("baskets")),
  
  // Latest computed values
  currentValue: v.number(),            // Index value (base 100 or actual $)
  previousValue: v.optional(v.number()),
  changePercent: v.optional(v.number()),
  
  // Quality metrics
  observationCount: v.number(),        // Data points in calculation
  avgDataAge: v.number(),              // Hours
  confidenceScore: v.number(),         // 0-1
  coveragePercent: v.optional(v.number()), // % of expected items with data
  
  // Volatility
  volatility7d: v.optional(v.number()),  // 7-day price variance
  volatility30d: v.optional(v.number()), // 30-day price variance
  
  computedAt: v.number(),
  createdAt: v.number(),
})
  .index("by_slug", ["slug"])
  .index("by_type", ["indexType"])
  .index("by_category", ["categoryId"])
  .index("by_region", ["regionId"]),

// Historical index values for time-series analysis
priceIndexHistory: defineTable({
  indexId: v.id("priceIndices"),
  value: v.number(),
  observationCount: v.number(),
  confidenceScore: v.number(),
  periodStart: v.number(),             // Start of period (daily/weekly)
  periodType: v.union(v.literal("daily"), v.literal("weekly"), v.literal("monthly")),
  computedAt: v.number(),
})
  .index("by_index_period", ["indexId", "periodStart"])
  .index("by_period_type", ["periodType", "periodStart"]),
```

### 0.7 Enhanced `storeProducts` for Freshness

```typescript
// ADD to storeProducts schema
freshnessScore: v.optional(v.number()),      // 0-1, decays over time
confidenceScore: v.optional(v.number()),     // 0-1, composite quality
observationCount: v.optional(v.number()),    // How many observations back this price
lastCorroborated: v.optional(v.number()),    // Last time another user confirmed
priceVsCategory: v.optional(v.number()),     // +0.05 = 5% above category avg
priceVsRegion: v.optional(v.number()),       // vs regional average
```

---

## Phase 1: Substitution Intelligence

**Priority: HIGH (Essential for OpenAisle Map)**
**Timeline: Immediately after Phase 0**
**Goal: Enable "smart equivalents" for basket comparison and product discovery**

### Why Substitution is Critical

The OpenAisle Map needs to answer: *"I want chocolate milk at the best price—show me ALL equivalent options across stores."*

This requires:
1. Knowing fairlife 52oz ≈ Horizon 52oz ≈ Publix brand 52oz (same cluster)
2. Knowing dairy milk and oat milk are cross-category substitutes for some users
3. Ranking by value within cluster (price per unit adjusted for quality tier)

### Implementation Steps

#### 1.1 Seed Initial Clusters from Catalog Items

```typescript
// In convex/substitution.ts

// Auto-generate clusters from catalogItems with same category + similar size
export const generateClustersFromCatalog = internalMutation({
  handler: async (ctx) => {
    const catalogItems = await ctx.db.query("catalogItems").collect();
    
    // Group by category + standardSize + standardUnit
    const groups = groupBy(catalogItems, item => 
      `${item.categoryId}_${item.standardSize}_${item.standardUnit}`
    );
    
    for (const [key, items] of Object.entries(groups)) {
      if (items.length < 2) continue; // Need 2+ for a cluster
      
      const cluster = await ctx.db.insert("substitutionClusters", {
        name: `${items[0].name} equivalents`,
        categoryId: items[0].categoryId,
        clusterType: "direct",
        sizeMin: items[0].standardSize * 0.9,
        sizeMax: items[0].standardSize * 1.1,
        sizeUnit: items[0].standardUnit,
        isActive: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      
      for (const item of items) {
        await ctx.db.insert("substitutionClusterMembers", {
          clusterId: cluster,
          catalogItemId: item._id,
          isPrimary: items.indexOf(item) === 0,
          createdAt: Date.now(),
        });
      }
    }
  }
});
```

#### 1.2 Query: Get Substitutes for Product

```typescript
export const getSubstitutes = query({
  args: { productId: v.id("products") },
  handler: async (ctx, { productId }) => {
    // Find clusters this product belongs to
    const memberships = await ctx.db
      .query("substitutionClusterMembers")
      .withIndex("by_product", q => q.eq("productId", productId))
      .collect();
    
    const substitutes = [];
    
    for (const membership of memberships) {
      const cluster = await ctx.db.get(membership.clusterId);
      if (!cluster?.isActive) continue;
      
      // Get all other members
      const members = await ctx.db
        .query("substitutionClusterMembers")
        .withIndex("by_cluster", q => q.eq("clusterId", cluster._id))
        .collect();
      
      for (const member of members) {
        if (member.productId === productId) continue;
        
        // Get product details + latest price
        const product = member.productId 
          ? await ctx.db.get(member.productId)
          : null;
        const catalogItem = member.catalogItemId
          ? await ctx.db.get(member.catalogItemId)
          : null;
        
        substitutes.push({
          cluster: cluster.name,
          clusterType: cluster.clusterType,
          product,
          catalogItem,
          qualityScore: member.qualityScore,
          pricePosition: member.pricePositionHint,
        });
      }
    }
    
    return substitutes;
  }
});
```

#### 1.3 UI Integration: Substitutes Panel

```tsx
// In components/product/SubstitutesPanel.tsx
export function SubstitutesPanel({ productId }: { productId: Id<"products"> }) {
  const substitutes = useQuery(api.substitution.getSubstitutes, { productId });
  
  if (!substitutes?.length) return null;
  
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Similar Products</CardTitle>
      </CardHeader>
      <CardContent>
        {Object.entries(groupBy(substitutes, s => s.clusterType)).map(([type, items]) => (
          <div key={type}>
            <Badge variant="outline" className="mb-2">
              {type === 'direct' ? 'Same Product' : 
               type === 'cross_brand' ? 'Different Brand' : 'Alternative'}
            </Badge>
            {items.map(item => (
              <SubstituteRow key={item.product?._id || item.catalogItem?._id} {...item} />
            ))}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
```

---

## Phase 2: Confidence & Liquidity Scoring

**Priority: HIGH**
**Timeline: Parallel with Phase 1**
**Goal: Trust data appropriately based on quality, recency, and corroboration**

### The Confidence Formula

```typescript
confidenceScore = (
  freshnessWeight * freshnessScore +      // 40%
  evidenceWeight * evidenceScore +         // 25%
  corroborationWeight * corroborationScore + // 20%
  reputationWeight * observerReputation    // 15%
)
```

#### Freshness Score (Time Decay)

```typescript
function calculateFreshnessScore(observedAt: number): number {
  const hoursAgo = (Date.now() - observedAt) / (1000 * 60 * 60);
  
  // Exponential decay with half-life of 72 hours (3 days)
  // After 3 days: 50%, After 6 days: 25%, After 9 days: 12.5%
  const halfLifeHours = 72;
  return Math.exp(-0.693 * hoursAgo / halfLifeHours);
}
```

#### Evidence Score

```typescript
function calculateEvidenceScore(observation: PriceObservation): number {
  let score = 0.5; // Base score for any observation
  
  if (observation.evidencePhotoUrl) score += 0.25;      // Photo evidence
  if (observation.matchConfidence === "high") score += 0.15;  // OCR confidence
  if (observation.matchMethod === "barcode") score += 0.10;   // Barcode-verified
  
  return Math.min(score, 1.0);
}
```

#### Corroboration Score

```typescript
function calculateCorroborationScore(observations: PriceObservation[]): number {
  // Multiple independent observers reporting same price
  const recentObs = observations.filter(o => 
    Date.now() - o.observedAt < 7 * 24 * 60 * 60 * 1000 // Last 7 days
  );
  
  const uniqueObservers = new Set(recentObs.map(o => o.ownerKey)).size;
  const priceConsensus = calculatePriceConsensus(recentObs);
  
  // More observers + tighter price consensus = higher score
  const observerScore = Math.min(uniqueObservers / 3, 1); // Max at 3 observers
  const consensusScore = priceConsensus;
  
  return (observerScore * 0.6) + (consensusScore * 0.4);
}

function calculatePriceConsensus(observations: PriceObservation[]): number {
  if (observations.length < 2) return 0.5;
  
  const prices = observations.map(o => o.priceCents);
  const mean = prices.reduce((a, b) => a + b, 0) / prices.length;
  const variance = prices.reduce((a, b) => a + (b - mean) ** 2, 0) / prices.length;
  const stdDev = Math.sqrt(variance);
  const coeffOfVariation = stdDev / mean;
  
  // Low variation = high consensus
  // CV < 0.02 (2%) = 1.0, CV > 0.10 (10%) = 0.0
  return Math.max(0, 1 - (coeffOfVariation / 0.10));
}
```

### Implementation: Confidence Calculation Mutation

```typescript
// In convex/confidence.ts

export const recalculateConfidence = internalMutation({
  args: { storeProductId: v.id("storeProducts") },
  handler: async (ctx, { storeProductId }) => {
    const storeProduct = await ctx.db.get(storeProductId);
    if (!storeProduct) return;
    
    // Get recent observations for this store+product
    const observations = await ctx.db
      .query("priceObservations")
      .withIndex("by_store_product_time", q => 
        q.eq("storeId", storeProduct.storeId)
         .eq("productId", storeProduct.productId)
      )
      .order("desc")
      .take(10);
    
    const latestObs = observations[0];
    if (!latestObs) return;
    
    // Calculate component scores
    const freshnessScore = calculateFreshnessScore(latestObs.observedAt);
    const evidenceScore = calculateEvidenceScore(latestObs);
    const corroborationScore = calculateCorroborationScore(observations);
    
    // Get observer reputation
    const observer = await getObserverReputation(ctx, latestObs.ownerKey);
    const reputationScore = observer?.priceAccuracyScore ?? 0.5;
    
    // Weighted combination
    const confidenceScore = (
      0.40 * freshnessScore +
      0.25 * evidenceScore +
      0.20 * corroborationScore +
      0.15 * reputationScore
    );
    
    // Update storeProduct
    await ctx.db.patch(storeProductId, {
      freshnessScore,
      confidenceScore,
      observationCount: observations.length,
      lastCorroborated: observations.length > 1 ? observations[1].observedAt : undefined,
    });
  }
});
```

### UI: Confidence Badge

```tsx
function ConfidenceBadge({ score }: { score: number }) {
  const level = score >= 0.8 ? "high" : score >= 0.5 ? "medium" : "low";
  const colors = {
    high: "bg-green-100 text-green-800",
    medium: "bg-yellow-100 text-yellow-800",
    low: "bg-red-100 text-red-800"
  };
  const labels = {
    high: "Fresh",
    medium: "Recent",
    low: "Stale"
  };
  
  return (
    <Badge className={colors[level]}>
      {labels[level]}
    </Badge>
  );
}
```

---

## Phase 3: Store Microstructure

**Priority: MEDIUM-HIGH**
**Timeline: After Phases 1 & 2**
**Goal: Characterize each store's pricing behavior for smarter recommendations**

### Store Classifications

| Type | Examples | Characteristics |
|---|---|---|
| **Premium** | Whole Foods, Sprouts | Higher margins, stable pricing, quality focus |
| **Mainstream** | Publix, Kroger | Moderate margins, frequent promos, loyalty programs |
| **Value** | Walmart, Target | Low margins, EDLP (everyday low price) |
| **Discount** | Aldi, Lidl | Ultra-low prices, limited selection, private label |
| **Dark Pool** | Instacart, delivery | Variable pricing, service fees, different structure |

### Metrics to Track

```typescript
interface StoreMicrostructure {
  // Price positioning
  avgPriceVsMarket: number;       // +0.08 = 8% above regional average
  priceVsCategory: Map<string, number>; // Per-category variance
  
  // Volatility
  priceVolatility: number;        // Stddev of price changes
  promotionFrequency: number;     // Promos per product per month
  promotionDepth: number;         // Avg discount depth (0.20 = 20% off)
  
  // Temporal patterns
  adCycleStart: DayOfWeek;        // When weekly ad starts
  markdownTiming: TimePattern;    // When markdowns happen
  
  // Data quality
  observationDensity: number;     // Observations per product per month
  coveragePercent: number;        // % of common items tracked
  avgDataAge: number;             // Avg hours since observation
}
```

### Computation Job

```typescript
// Run weekly via Convex cron
export const computeStoreMicrostructure = internalMutation({
  handler: async (ctx) => {
    const stores = await ctx.db.query("stores").collect();
    const regionPrices = await computeRegionalAverages(ctx);
    
    for (const store of stores) {
      const observations = await ctx.db
        .query("priceObservations")
        .withIndex("by_store_product_time", q => q.eq("storeId", store._id))
        .collect();
      
      // Calculate metrics
      const metrics = {
        avgPriceVsMarket: calculatePriceVsMarket(observations, regionPrices),
        priceVolatility: calculateVolatility(observations),
        promotionFrequency: countPromotions(observations),
        promotionDepth: calculateAvgDiscount(observations),
        observationCount: observations.length,
        avgObservationAge: calculateAvgAge(observations),
        coverageScore: await calculateCoverage(ctx, store._id, observations),
        pricingTier: classifyPricingTier(observations, regionPrices),
        computedAt: Date.now(),
      };
      
      // Upsert microstructure record
      const existing = await ctx.db
        .query("storeMicrostructure")
        .withIndex("by_store", q => q.eq("storeId", store._id))
        .first();
      
      if (existing) {
        await ctx.db.patch(existing._id, metrics);
      } else {
        await ctx.db.insert("storeMicrostructure", {
          storeId: store._id,
          ...metrics,
        });
      }
    }
  }
});
```

---

## Phase 4: Regional Market Indices

**Priority: MEDIUM**
**Timeline: After core functionality stable**
**Goal: Enable "How do prices in my area compare?" analysis**

### Index Types

1. **Category Index**: "Orlando Metro Dairy Index" — avg price of dairy across all stores in region
2. **Basket Index**: "Essential Staples Index" — cost of a standard basket in region
3. **Store Index**: "Publix Orlando Premium" — how much Publix deviates from regional average
4. **Brand Index**: "fairlife Price Index" — track a brand's pricing across region/time

### Index Calculation

```typescript
export const computeCategoryIndex = internalMutation({
  args: {
    categoryId: v.id("productCategories"),
    regionId: v.id("marketRegions"),
  },
  handler: async (ctx, { categoryId, regionId }) => {
    const region = await ctx.db.get(regionId);
    const category = await ctx.db.get(categoryId);
    if (!region || !category) return;
    
    // Get stores in region
    const storesInRegion = await getStoresInRegion(ctx, region);
    
    // Get products in category
    const productsInCategory = await getProductsInCategory(ctx, categoryId);
    
    // Collect price observations
    const observations: { unitPriceCents: number; confidenceScore: number }[] = [];
    
    for (const store of storesInRegion) {
      for (const product of productsInCategory) {
        const storeProduct = await ctx.db
          .query("storeProducts")
          .withIndex("by_store_product", q => 
            q.eq("storeId", store._id).eq("productId", product._id)
          )
          .first();
        
        if (storeProduct?.unitPriceCents) {
          observations.push({
            unitPriceCents: storeProduct.unitPriceCents,
            confidenceScore: storeProduct.confidenceScore ?? 0.5,
          });
        }
      }
    }
    
    if (observations.length === 0) return;
    
    // Confidence-weighted average
    const totalWeight = observations.reduce((sum, o) => sum + o.confidenceScore, 0);
    const weightedSum = observations.reduce(
      (sum, o) => sum + o.unitPriceCents * o.confidenceScore, 0
    );
    const indexValue = weightedSum / totalWeight;
    
    // Calculate confidence of the index itself
    const avgDataAge = await calculateAvgDataAge(ctx, observations);
    const indexConfidence = calculateIndexConfidence(observations.length, avgDataAge);
    
    // Store index
    const indexSlug = `${region.slug}-${category.slug}`;
    await upsertIndex(ctx, {
      name: `${region.name} ${category.name} Index`,
      slug: indexSlug,
      indexType: "category",
      categoryId,
      regionId,
      currentValue: indexValue,
      observationCount: observations.length,
      avgDataAge,
      confidenceScore: indexConfidence,
      computedAt: Date.now(),
    });
  }
});
```

---

## Phase 5: Synthetic Instruments

**Priority: LOW (Future)**
**Timeline: After adoption grows**
**Goal: Advanced analytics for power users and research**

### Benchmark Indices

1. **OpenAisle Grocery Price Index (OGPI)**: Broad market measure across all categories
2. **Essential Staples Index**: Non-discretionary items (milk, bread, eggs, etc.)
3. **Value Basket Index**: Minimum-cost nutritionally adequate diet

### User-Facing Insights

1. **Personal Inflation Beta**: "Your basket is more sensitive to dairy inflation than average"
2. **Diversification Score**: "You shop at 1 store—consider adding Aldi for savings"
3. **Arbitrage Alerts**: "Fairlife is $2 cheaper at Walmart this week"

### Price Prediction (Experimental)

```typescript
// Based on historical patterns
interface PricePrediction {
  productId: string;
  storeId: string;
  predictedPrice: number;
  confidence: number;
  reasoning: string; // "Historically goes on sale every 4 weeks, due in ~5 days"
}
```

---

## Implementation Sequence

### Immediate (This Sprint)

```
Week 1-2: Phase 0 - Schema Foundation
├── Add confidence fields to priceObservations
├── Add reputation fields to userStats
├── Create storeMicrostructure table
├── Create substitutionClusters + members tables
├── Create marketRegions table
├── Create priceIndices + history tables
├── Add freshness fields to storeProducts
└── Run migration for existing data
```

### Short-Term (Next 2-4 Weeks)

```
Week 3-4: Phase 1 - Substitution Intelligence
├── Seed clusters from catalogItems
├── Build getSubstitutes query
├── Add SubstitutesPanel to product view
├── Integrate substitutes into basket comparison
└── Admin UI for cluster management

Week 5-6: Phase 2 - Confidence Scoring
├── Implement confidence calculation functions
├── Add recalculation trigger on new observations
├── Build ConfidenceBadge component
├── Update basket comparison to weight by confidence
└── Add freshness indicators to all price displays
```

### Medium-Term (1-2 Months)

```
Week 7-8: Phase 3 - Store Microstructure
├── Implement classification algorithm
├── Build weekly computation job
├── Add store profile cards with metrics
├── Surface "store type" in comparisons
└── Add "stores like this" recommendations

Week 9-10: Phase 4 - Regional Indices
├── Seed marketRegions for major metros
├── Implement category index computation
├── Build regional comparison views
├── Add "vs. regional average" to prices
└── Create index history tracking
```

### Long-Term (3+ Months)

```
Phase 5: Synthetic Instruments
├── Design OGPI methodology
├── Build benchmark index computation
├── Create personal inflation tracking
├── Implement price predictions (experimental)
└── Research API for academics/journalists
```

---

## Key Decisions Required

### 1. Sparse Data Strategy

**Question**: With limited early data, how do we calculate meaningful indices?

**Options**:
- A) Show "insufficient data" until threshold met (honest but limited)
- B) Fall back to chain-level → regional → national averages (more coverage, less accurate)
- C) Use Bayesian priors from Open Food Facts or other sources (complex but robust)

**Recommendation**: Option B with clear labeling ("Based on 3 observations" vs "Based on regional average")

### 2. Confidence Visibility

**Question**: How much of the confidence machinery do we expose to users?

**Options**:
- A) Full transparency (show all scores, explain methodology)
- B) Simple badges only ("Fresh" / "Stale")
- C) Hybrid (badges by default, drill-down for power users)

**Recommendation**: Option C — most users want simple signals, researchers want details

### 3. Index Computation Frequency

**Question**: How often to recompute indices?

**Options**:
- A) Real-time (on every observation)
- B) Scheduled (hourly/daily)
- C) On-demand (when queried, with caching)

**Recommendation**: Daily scheduled + cache invalidation on significant changes

### 4. Geographic Market Boundaries

**Question**: How to define market regions?

**Options**:
- A) Official MSAs (Metropolitan Statistical Areas)
- B) User's current location + radius
- C) Store chain regions (Publix Florida Division, etc.)
- D) Custom clustering based on store density

**Recommendation**: Start with MSAs for major metros, user location + radius elsewhere

---

## Success Metrics

### Phase 0 Complete When:
- [ ] All new tables exist in schema
- [ ] Existing data migrated
- [ ] No breaking changes to existing features

### Phase 1 Complete When:
- [ ] 80% of catalogItems are in at least one cluster
- [ ] Substitutes shown on product pages
- [ ] Basket comparison uses substitutes

### Phase 2 Complete When:
- [ ] All storeProducts have confidence scores
- [ ] Confidence badges visible in UI
- [ ] Price comparisons weight by confidence

### Phase 3 Complete When:
- [ ] All stores have microstructure classification
- [ ] Store type visible in store selector
- [ ] Weekly computation job running

### Phase 4 Complete When:
- [ ] Top 10 metros have category indices
- [ ] "vs. regional average" shown on prices
- [ ] Index history tracked for trend analysis

---

## Appendix: The Deepseek System Map (Reference)

```
RAW OBSERVATIONS
     ↓
[Atomic Layer: SKU-Store-Timestamp Triples]
     ↓
[Confidence Weighting & Cleaning]
     ↓
           ┌─────────────────┬─────────────────┐
           │                 │                 │
   [Venue Analysis]  [Temporal Analysis]  [Attribute Analysis]
   (Store-as-Exchange) (Patterns & Trends) (Quality Factors)
           │                 │                 │
           └─────────────────┼─────────────────┘
                             ↓
                [Aggregation Engine]
                     │            │
            ┌────────┴──────┐    └─────────────┐
            ▼               ▼                   ▼
    [Brand Indices]   [Category ETFs]   [Store Baskets]
            │               │                   │
            └───────┬───────┘                   │
                    ↓                            ↓
          [Cross-Dimension Synthesis]    [Personalization]
                    │                            │
                    └────────────┬───────────────┘
                                 ↓
                    [Derived Signals & Insights]
                          │              │
                    [Substitution Maps]  [Arbitrage Signals]
                          │              │
                          └──────┬───────┘
                                 ↓
                   [Synthetic Instruments & Benchmarks]
                                 ↓
                   [User-Facing Insights & Recommendations]
```

---

*Document Version: 1.0*
*Last Updated: February 6, 2026*
*Authors: OpenAisle Team + LLM Collaboration*
