# OpenAisle Product Taxonomy Design

**Status: ✅ IMPLEMENTED**

> Schema updated in `convex/schema.ts`
> Seed data in `convex/taxonomySeed.ts`  
> Query functions in `convex/taxonomy.ts`

## The Problem

Different stores sell equivalent products with different UPCs:
- Publix Purified Drinking Water (UPC: 041415123456)
- Aldi PurAqua Drinking Water (UPC: 041498123456)
- Great Value Drinking Water (UPC: 078742123456)

These are all **the same concept** ("Purified Drinking Water, 1 Gallon") but tracked separately.

## Solution: Three-Level Hierarchy

```
┌─────────────────────────────────────────────────────────────────┐
│ Level 1: DEPARTMENT (productType)                               │
│ food | beauty | petfood | products                              │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ Level 2: CATEGORY                                               │
│ Beverages > Waters > Purified Water                             │
│ Dairy > Milk > Whole Milk                                       │
│ Produce > Fruits > Apples > Gala Apples                         │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ Level 3: CATALOG ITEM (Canonical Concept)                       │
│ "Purified Drinking Water, 1 Gallon"                             │
│ "Whole Milk, 1 Gallon"                                          │
│ "Gala Apples" (sold by lb)                                      │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│ Level 4: PRODUCTS (Individual UPCs)                             │
│ ├── Publix Purified Water 1 Gal (UPC: 041415...)               │
│ ├── Aldi PurAqua Water 1 Gal (UPC: 041498...)                  │
│ ├── Great Value Water 1 Gal (UPC: 078742...)                   │
│ └── Dasani Water 1 Gal (UPC: 049000...) [National Brand]       │
└─────────────────────────────────────────────────────────────────┘
```

## Data Model

### Categories Table (NEW)
```typescript
categories: defineTable({
  slug: v.string(),           // "beverages", "waters", "purified-water"
  name: v.string(),           // "Purified Water"
  department: v.string(),     // "food" | "beauty" | "petfood" | "products"
  parentSlug: v.optional(v.string()), // "waters" → parent is "beverages"
  level: v.number(),          // 1, 2, 3 (depth in tree)
  sortOrder: v.number(),      // for display ordering
})
```

### Catalog Items Table (ENHANCED)
```typescript
catalogItems: defineTable({
  slug: v.string(),           // "purified-water-1-gal"
  name: v.string(),           // "Purified Drinking Water, 1 Gallon"
  categorySlug: v.string(),   // "purified-water"
  department: v.string(),     // "food"
  
  // Size/Unit normalization
  standardSize: v.optional(v.number()),  // 128 (oz) or 1 (gal)
  standardUnit: v.string(),   // "gal", "oz", "lb", "ct", "ea"
  
  // For produce/deli (variable weight)
  isVariableWeight: v.boolean(),
  defaultPriceBasis: v.string(), // "lb", "ea", "oz"
  
  // Search
  searchTerms: v.array(v.string()), // ["water", "drinking water", "purified"]
  
  // Metadata
  isCommon: v.boolean(),      // frequently purchased item
  imageUrl: v.optional(v.string()),
})
```

### Product Catalog Links (ENHANCED)
```typescript
productCatalogLinks: defineTable({
  productId: v.id("products"),      // The UPC product
  catalogItemId: v.id("catalogItems"), // The canonical concept
  chainId: v.optional(v.id("storeChains")), // null = national brand
  
  isStoreBrand: v.boolean(),
  isEquivalent: v.boolean(),  // true = same quality tier
  isPremium: v.boolean(),     // true = premium version
  isValue: v.boolean(),       // true = budget version
  
  // Size mapping (if product size differs from catalog standard)
  sizeMultiplier: v.optional(v.number()), // 0.5 for half-gallon linked to gallon concept
})
```

## Simplified Categories for MVP

Based on Open Food Facts but streamlined:

### Food Department
```
food/
├── beverages/
│   ├── waters/
│   │   ├── purified-water
│   │   ├── spring-water
│   │   └── sparkling-water
│   ├── sodas/
│   ├── juices/
│   ├── sports-drinks/
│   ├── energy-drinks/
│   ├── coffee-tea/
│   └── milk-alternatives/
├── dairy/
│   ├── milk/
│   │   ├── whole-milk
│   │   ├── 2-percent-milk
│   │   ├── skim-milk
│   │   └── lactose-free-milk
│   ├── cheese/
│   ├── yogurt/
│   ├── butter-margarine/
│   └── eggs/
├── meat-seafood/
│   ├── beef/
│   ├── chicken/
│   ├── pork/
│   ├── turkey/
│   └── seafood/
├── produce/
│   ├── fruits/
│   │   ├── apples/
│   │   ├── bananas/
│   │   ├── berries/
│   │   └── citrus/
│   └── vegetables/
│       ├── leafy-greens/
│       ├── root-vegetables/
│       └── tomatoes/
├── bread-bakery/
├── frozen/
├── pantry/
│   ├── cereals/
│   ├── pasta-rice/
│   ├── canned-goods/
│   ├── condiments/
│   └── snacks/
└── deli-prepared/
```

### Beauty Department
```
beauty/
├── hygiene/
│   ├── toothpaste/
│   ├── deodorant/
│   ├── soap-body-wash/
│   └── shampoo-conditioner/
├── skincare/
├── makeup/
└── hair-care/
```

### Products Department (Household)
```
products/
├── cleaning/
│   ├── laundry/
│   ├── dish-soap/
│   └── household-cleaners/
├── paper-products/
│   ├── toilet-paper/
│   ├── paper-towels/
│   └── tissues/
└── baby/
    ├── diapers/
    └── wipes/
```

### Pet Food Department
```
petfood/
├── dog-food/
│   ├── dry-dog-food/
│   └── wet-dog-food/
├── cat-food/
│   ├── dry-cat-food/
│   └── wet-cat-food/
└── pet-treats/
```

## How It Works in Practice

### Scenario: User searches "water"

1. **Search hits catalog items** with "water" in searchTerms
2. **Returns canonical concepts**:
   - "Purified Drinking Water, 1 Gallon"
   - "Spring Water, 24-Pack"
   - "Sparkling Water, 12-Pack"

3. **User adds "Purified Drinking Water, 1 Gallon" to basket**

4. **Basket compares across stores**:
   ```
   Publix: Publix Water $1.29 | Dasani $1.99
   Aldi: PurAqua $0.89
   Walmart: Great Value $0.88 | Dasani $1.79
   ```

### Scenario: User scans Publix Water UPC

1. **Product found**: Publix Purified Water 1 Gal
2. **Link found**: → "Purified Drinking Water, 1 Gallon"
3. **Can compare to equivalent** at other stores
4. **Add to basket as the catalog item** (not the specific UPC)

## Basket Storage Change

Instead of storing `productId` in basket items, store `catalogItemId`:

```typescript
basketItems: defineTable({
  basketId: v.id("baskets"),
  catalogItemId: v.id("catalogItems"),  // ← The canonical concept
  preferredProductId: v.optional(v.id("products")), // ← Optional: specific UPC preference
  quantity: v.number(),
  // ...
})
```

When viewing basket at a store:
1. Look up all products linked to the `catalogItemId`
2. Filter by current store's chain
3. Show best available option (store brand or national)

## Benefits

1. **True cross-store comparison**: Compare "Milk" not "UPC 123 vs UPC 456"
2. **Store brand equivalence**: Automatically knows Publix water ≈ Aldi water
3. **Cleaner search**: Search returns concepts, not duplicate UPCs
4. **Better price tracking**: Track category-level price trends
5. **Smarter recommendations**: "You usually buy store brand milk"

## Migration Path

1. Keep existing `products` table (all UPCs)
2. Build out `catalogItems` with common grocery items
3. Create `productCatalogLinks` mapping UPCs → concepts
4. Update basket to use `catalogItemId`
5. Update search to search `catalogItems` first
