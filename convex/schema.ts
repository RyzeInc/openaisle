import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

/**
 * OpenAisle data model (MVP)
 * - Keeps existing demo tables (messages/posts/items)
 * - Adds foundations for scanning + store-to-store price comparisons
 */
const schema = defineSchema({
  // ---- identity / profile (pseudonymous) ----
  users: defineTable({
    clerkUserId: v.string(),
    // Optional: set later once phone-first auth is in place.
    phoneHash: v.optional(v.string()),
    createdAt: v.number(),
    status: v.union(v.literal("active"), v.literal("restricted"), v.literal("banned")),
  }).index("by_clerkUserId", ["clerkUserId"]),

  profiles: defineTable({
    userId: v.id("users"),
    screenName: v.string(),
    avatarId: v.string(),
    bio: v.string(),
    // rename limits
    screenNameChangedAt: v.optional(v.number()),
    screenNameChangeCount: v.number(),
  })
    .index("by_userId", ["userId"])
    .index("by_screenName", ["screenName"]),

  userStats: defineTable({
    userId: v.id("users"),
    communityPoints: v.number(),
    contributionsCount: v.number(),
    streakDays: v.number(),
    updatedAt: v.number(),
  }).index("by_userId", ["userId"]),

  // ---- existing demo tables ----
  messages: defineTable({
    body: v.string(),
    userId: v.string(),
    createdAt: v.number(),
  }),

  posts: defineTable({
    authorId: v.string(),
    content: v.string(),
    mediaUrl: v.optional(v.string()),
    createdAt: v.number(),
    location: v.optional(v.string()),
    pseudonym: v.string(),
    tags: v.array(v.string()),
  }).index("by_createdAt", ["createdAt"]),

  likes: defineTable({
    postId: v.id("posts"),
    userId: v.string(),
    createdAt: v.number(),
  }).index("by_post_user", ["postId", "userId"]),

  // NOTE: keep fields aligned with convex/posts.ts + components/posts/PostComments.tsx
  comments: defineTable({
    postId: v.id("posts"),
    authorId: v.string(),
    content: v.string(),
    pseudonym: v.string(),
    createdAt: v.number(),
  }).index("by_post_createdAt", ["postId", "createdAt"]),

  items: defineTable({
    name: v.string(),
    category: v.string(),
    brand: v.string(),
    size: v.string(),
    sizeNumeric: v.optional(v.number()),
    price: v.number(),
    pricePerUnit: v.optional(v.number()),
    createdAt: v.number(),
  }),

  // ---- price transparency foundations ----
  storeChains: defineTable({
    name: v.string(),
    slug: v.string(),
    createdAt: v.number(),
  }).index("by_slug", ["slug"]),

  stores: defineTable({
    chainId: v.id("storeChains"),
    name: v.string(),
    // "chain_default" = chain-wide placeholder, "location" = real GPS store
    kind: v.union(v.literal("chain_default"), v.literal("location")),
    address: v.optional(v.string()),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_chain", ["chainId"])
    .index("by_kind", ["kind"]),

  userStoreState: defineTable({
    ownerKey: v.string(), // userId or deviceId
    currentStoreId: v.optional(v.id("stores")),
    compareStoreId: v.optional(v.id("stores")),
    lastLat: v.optional(v.number()),
    lastLng: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_owner", ["ownerKey"]),

  products: defineTable({
    upc: v.string(),
    name: v.optional(v.string()),
    brand: v.optional(v.string()),
    sizeText: v.optional(v.string()),
    // Open Food Facts integration fields
    imageUrl: v.optional(v.string()),
    offLastModifiedT: v.optional(v.number()), // OFF last_modified_t (ms)
    source: v.optional(
      v.union(v.literal("openfoodfacts"), v.literal("manual"), v.literal("seed"))
    ),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_upc", ["upc"]),

  // Canonical concept for swap/equivalence ("Whole milk 1 gal", "Gala apples", etc.)
  catalogItems: defineTable({
    name: v.string(),
    // Optional: for produce/deli concepts
    defaultUnit: v.optional(v.string()), // "lb", "ea", etc
    createdAt: v.number(),
  }),

  // Links a UPC product to a canonical concept (optionally chain-specific for store brands)
  productCatalogLinks: defineTable({
    productId: v.id("products"),
    catalogItemId: v.id("catalogItems"),
    chainId: v.optional(v.id("storeChains")),
    isStoreBrand: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_product", ["productId"])
    .index("by_catalog", ["catalogItemId"])
    .index("by_catalog_chain", ["catalogItemId", "chainId"]),

  priceObservations: defineTable({
    ownerKey: v.string(),
    storeId: v.id("stores"),
    productId: v.optional(v.id("products")),
    catalogItemId: v.optional(v.id("catalogItems")),

    // Always store as integer cents - the "display price" (big number on shelf)
    priceCents: v.number(),

    // Price basis: "each" | "lb" | "oz" | "ct" etc - inferred from shelf tag when possible
    priceBasis: v.optional(v.string()), // "each", "lb", "oz", "100ct", etc. - optional for backward compat

    // Legacy field for backward compatibility
    priceType: v.optional(v.string()),

    // Unit price (smaller number on shelf, e.g., "17.48¢/oz") - stored as cents
    unitPriceCents: v.optional(v.number()),
    unitBasis: v.optional(v.string()), // "oz", "lb", "100ct", etc.

    // For range-weight items (e.g., "9-14 oz" bags)
    sizeMin: v.optional(v.number()), // min size in unit basis (e.g., 9)
    sizeMax: v.optional(v.number()), // max size in unit basis (e.g., 14)
    sizeUnit: v.optional(v.string()), // "oz", "lb", etc.

    // Promotions (e.g., "BOGO", "2/$5")
    promotionText: v.optional(v.string()), // raw text from tag
    promotionEffectiveCents: v.optional(v.number()), // computed effective unit price

    // Match confidence
    matchConfidence: v.optional(v.union(v.literal("high"), v.literal("medium"), v.literal("low"))),
    matchMethod: v.optional(v.string()), // "shelf_tag", "barcode", "manual"

    // Evidence
    evidencePhotoUrl: v.optional(v.string()),

    source: v.union(v.literal("scan"), v.literal("manual")),
    observedAt: v.number(),
  })
    .index("by_store_product_time", ["storeId", "productId", "observedAt"])
    .index("by_store_catalog_time", ["storeId", "catalogItemId", "observedAt"])
    .index("by_owner", ["ownerKey"]),

  // Latest per-store product snapshot for fast search + basket lookups.
  storeProducts: defineTable({
    storeId: v.id("stores"),
    productId: v.id("products"),
    upc: v.string(),
    name: v.string(),
    brand: v.optional(v.string()),
    sizeText: v.optional(v.string()),
    searchText: v.string(),
    isStoreBrand: v.optional(v.boolean()),

    // Price fields aligned with priceObservations
    priceCents: v.number(),
    priceBasis: v.optional(v.string()), // "each", "lb", "oz" - optional for backward compat
    unitPriceCents: v.optional(v.number()),
    unitBasis: v.optional(v.string()),

    // Legacy fields for backward compatibility
    priceType: v.optional(v.string()),
    unit: v.optional(v.string()),
    unitQuantity: v.optional(v.number()),

    // Range-weight support
    sizeMin: v.optional(v.number()),
    sizeMax: v.optional(v.number()),
    sizeUnit: v.optional(v.string()),

    // Promotions
    promotionText: v.optional(v.string()),
    promotionEffectiveCents: v.optional(v.number()),

    // Confidence
    matchConfidence: v.optional(v.union(v.literal("high"), v.literal("medium"), v.literal("low"))),

    observedAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_store_product", ["storeId", "productId"])
    .index("by_product", ["productId"])
    .index("by_store_updated", ["storeId", "updatedAt"])
    .searchIndex("search_store_products", {
      searchField: "searchText",
      filterFields: ["storeId", "brand"],
    }),

  baskets: defineTable({
    ownerKey: v.string(),
    name: v.string(),
    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_owner", ["ownerKey"]),

  basketItems: defineTable({
    basketId: v.id("baskets"),
    productId: v.optional(v.id("products")),
    catalogItemId: v.optional(v.id("catalogItems")),
    quantity: v.number(),
    // For produce/variable weight: "lb", "ea", etc.
    quantityUnit: v.optional(v.string()),
    // For variable-weight items added from a $/lb price
    estimatedWeight: v.optional(v.number()), // e.g., 2.3 lbs
    
    // User preferences for "canonical intent" basket
    preferredBrand: v.optional(v.string()),
    allowSubstitute: v.optional(v.boolean()), // default true
    allowDifferentSize: v.optional(v.boolean()), // default true
    
    addedAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_basket", ["basketId"])
    .index("by_basket_product", ["basketId", "productId"]),
});

export default schema;
