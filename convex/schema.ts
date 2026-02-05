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
    displayName: v.optional(v.string()), // Custom display name for admin-curated naming
    // "chain_default" = chain-wide placeholder, "location" = real GPS store
    kind: v.union(v.literal("chain_default"), v.literal("location")),
    address: v.optional(v.string()),
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    hidden: v.optional(v.boolean()), // Hidden stores don't show in the app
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
    displayName: v.optional(v.string()), // Custom display name for admin-curated naming
    brand: v.optional(v.string()),
    sizeText: v.optional(v.string()),
    servingSize: v.optional(v.string()),

    // Product Type / Department (maps to OFF databases)
    // - food: Open Food Facts (food products)
    // - beauty: Open Beauty Facts (cosmetics, personal care)
    // - petfood: Open Pet Food Facts (pet food, treats)
    // - products: Open Products Facts (household, cleaning, etc.)
    // - other: Uncategorized or manual entries
    productType: v.optional(
      v.union(
        v.literal("food"),
        v.literal("beauty"),
        v.literal("petfood"),
        v.literal("products"),
        v.literal("other")
      )
    ),

    // Categories within the productType (EN-only from OFF taxonomy)
    // e.g., ["en:beverages", "en:sodas", "en:colas"] for food
    // e.g., ["en:shampoos", "en:hair-care"] for beauty
    categories: v.optional(v.array(v.string())),

    // Open Food Facts integration fields
    // Images - stored locally after fetching from OFF
    imageUrl: v.optional(v.string()), // Primary product image (our storage)
    imageUrlSmall: v.optional(v.string()), // Thumbnail version
    imageUrlOriginal: v.optional(v.string()), // Original OFF URL (for re-fetch if needed)
    imageIngredientsUrl: v.optional(v.string()),
    imageNutritionUrl: v.optional(v.string()),

    // Nutrition data (stored as JSON object)
    nutrition: v.optional(
      v.object({
        calories100g: v.optional(v.number()),
        caloriesServing: v.optional(v.number()),
        fat100g: v.optional(v.number()),
        fatServing: v.optional(v.number()),
        saturatedFat100g: v.optional(v.number()),
        saturatedFatServing: v.optional(v.number()),
        carbs100g: v.optional(v.number()),
        carbsServing: v.optional(v.number()),
        sugars100g: v.optional(v.number()),
        sugarsServing: v.optional(v.number()),
        fiber100g: v.optional(v.number()),
        fiberServing: v.optional(v.number()),
        protein100g: v.optional(v.number()),
        proteinServing: v.optional(v.number()),
        sodium100g: v.optional(v.number()),
        sodiumServing: v.optional(v.number()),
      })
    ),
    nutriscoreGrade: v.optional(v.string()), // "a", "b", "c", "d", "e"
    nutriscoreScore: v.optional(v.number()),
    novaGroup: v.optional(v.number()), // 1-4 (food processing level)

    // Ingredients & allergens
    ingredientsText: v.optional(v.string()),
    allergens: v.optional(v.array(v.string())),
    traces: v.optional(v.array(v.string())),

    // OFF metadata
    offLastModifiedT: v.optional(v.number()), // OFF last_modified_t (ms)
    offCreatedT: v.optional(v.number()),
    offCompleteness: v.optional(v.number()), // 0-1 score

    // Location/availability
    isUSProduct: v.optional(v.boolean()),

    // Data source tracking
    source: v.optional(
      v.union(v.literal("openfoodfacts"), v.literal("manual"), v.literal("seed"))
    ),

    // Moderation for user-submitted products
    moderationStatus: v.optional(
      v.union(v.literal("pending"), v.literal("approved"), v.literal("rejected"))
    ),
    moderationNote: v.optional(v.string()),
    moderatedAt: v.optional(v.number()),
    moderatedBy: v.optional(v.id("users")),

    // Submission tracking for manual entries
    submittedBy: v.optional(v.string()), // ownerKey of submitter
    submittedImageStorageId: v.optional(v.id("_storage")), // Convex storage ID for uploaded image

    // Search text for full-text search (name + brand combined)
    searchText: v.optional(v.string()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_upc", ["upc"])
    .index("by_moderation", ["moderationStatus"])
    .searchIndex("search_products", {
      searchField: "searchText",
      filterFields: ["brand", "productType"],
    }),

  // ---- Product Taxonomy (Category Hierarchy) ----
  // Level 1: Product Type is already on products table (food, beauty, petfood, products, other)
  
  // Level 2 & 3: Categories with parent references for hierarchy
  productCategories: defineTable({
    // Category name (e.g., "Beverages", "Water", "Sparkling Water")
    name: v.string(),
    // URL-friendly slug (e.g., "beverages", "water", "sparkling-water")
    slug: v.string(),
    // Parent category ID (null for top-level categories)
    parentId: v.optional(v.id("productCategories")),
    // Which product type this category belongs to
    productType: v.union(
      v.literal("food"),
      v.literal("beauty"),
      v.literal("petfood"),
      v.literal("products"),
      v.literal("other")
    ),
    // Hierarchy depth (0 = top-level category, 1 = subcategory, 2 = sub-subcategory)
    depth: v.number(),
    // Display order within parent
    sortOrder: v.optional(v.number()),
    // Optional description
    description: v.optional(v.string()),
    // OFF taxonomy tag mapping (e.g., "en:beverages")
    offTag: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_parent", ["parentId"])
    .index("by_productType", ["productType"])
    .index("by_offTag", ["offTag"]),

  // Level 4: Canonical concepts for swap/equivalence ("Whole milk 1 gal", "Gala apples", etc.)
  catalogItems: defineTable({
    name: v.string(),
    // Category this concept belongs to (links to productCategories)
    categoryId: v.optional(v.id("productCategories")),
    // Standardized size/quantity info for grouping
    standardSize: v.optional(v.number()), // e.g., 128 (for 1 gallon = 128 oz)
    standardUnit: v.optional(v.string()), // e.g., "oz", "ml", "ct", "lb"
    // Human-readable size (e.g., "1 gallon", "24 pack")
    displaySize: v.optional(v.string()),
    // Optional: for produce/deli concepts
    defaultUnit: v.optional(v.string()), // "lb", "ea", etc
    // Searchable keywords for matching
    keywords: v.optional(v.array(v.string())),
    createdAt: v.number(),
  })
    .index("by_category", ["categoryId"])
    .index("by_name", ["name"]),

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

  // ---- achievements & gamification ----
  badges: defineTable({
    slug: v.string(), // unique identifier: "first_scan", "price_pioneer", etc.
    name: v.string(),
    description: v.string(),
    iconId: v.string(), // icon identifier for rendering
    category: v.union(
      v.literal("contribution"), // price scans, data quality
      v.literal("streak"), // daily activity streaks
      v.literal("community"), // social engagement
      v.literal("milestone") // account milestones
    ),
    tier: v.union(v.literal("bronze"), v.literal("silver"), v.literal("gold"), v.literal("platinum")),
    pointsAwarded: v.number(),
    // Unlock criteria (evaluated in code)
    unlockThreshold: v.optional(v.number()), // e.g., 10 scans, 7-day streak
    createdAt: v.number(),
  }).index("by_slug", ["slug"]),

  userBadges: defineTable({
    userId: v.id("users"),
    badgeId: v.id("badges"),
    unlockedAt: v.number(),
    // Progress tracking for progressive badges
    progress: v.optional(v.number()), // current count toward next tier
  })
    .index("by_user", ["userId"])
    .index("by_user_badge", ["userId", "badgeId"]),

  userStreaks: defineTable({
    userId: v.id("users"),
    streakType: v.string(), // "daily_scan", "daily_login", etc.
    currentStreak: v.number(),
    longestStreak: v.number(),
    lastActivityDate: v.string(), // ISO date string "2026-01-05"
    updatedAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_type", ["userId", "streakType"]),

  avatarCosmetics: defineTable({
    slug: v.string(), // "crown_gold", "halo_green", etc.
    name: v.string(),
    description: v.string(),
    type: v.union(
      v.literal("frame"), // profile frame/border
      v.literal("background"), // avatar background color/pattern
      v.literal("accessory"), // hat, glasses, etc.
      v.literal("effect") // sparkle, glow, etc.
    ),
    tier: v.union(v.literal("common"), v.literal("rare"), v.literal("epic"), v.literal("legendary")),
    // Unlock method
    unlockMethod: v.union(
      v.literal("badge"), // unlocked by earning a badge
      v.literal("streak"), // unlocked by streak milestone
      v.literal("points"), // purchased with community points
      v.literal("default") // available from start
    ),
    unlockRequirement: v.optional(v.string()), // badge slug, streak count, or point cost
    previewUrl: v.optional(v.string()),
    createdAt: v.number(),
  }).index("by_slug", ["slug"]),

  userCosmetics: defineTable({
    userId: v.id("users"),
    cosmeticId: v.id("avatarCosmetics"),
    unlockedAt: v.number(),
    equipped: v.boolean(), // currently in use
  })
    .index("by_user", ["userId"])
    .index("by_user_cosmetic", ["userId", "cosmeticId"]),

  // ---- contribution tracking ----
  contributionLog: defineTable({
    userId: v.id("users"),
    type: v.union(
      v.literal("price_scan"), // scanned and submitted a price
      v.literal("price_update"), // updated an existing price
      v.literal("new_product"), // added a new product
      v.literal("photo_evidence"), // submitted photo evidence
      v.literal("community_post"), // made a community post
      v.literal("helpful_vote") // received a helpful vote
    ),
    referenceId: v.optional(v.string()), // priceObservation id, post id, etc.
    pointsEarned: v.number(),
    createdAt: v.number(),
  })
    .index("by_user", ["userId"])
    .index("by_user_type", ["userId", "type"])
    .index("by_createdAt", ["createdAt"]),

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

  // ---- Training data collection (for model improvement) ----
  trainingScans: defineTable({
    // Raw image data
    imageBase64: v.string(),  // base64 encoded image
    imageHash: v.string(),     // hash to deduplicate exact same images
    
    // Model's detection
    detectedPrice: v.optional(v.number()),
    detectedConfidence: v.optional(v.number()),
    
    // User's correction (if model was wrong)
    correctedPrice: v.optional(v.number()),
    userCorrected: v.boolean(),  // true if user corrected the model
    
    // Context
    storeId: v.optional(v.string()),
    barcode: v.optional(v.string()),
    modelVersion: v.string(),  // which model version made the prediction
    
    // Status
    timestamp: v.number(),
    usedForTraining: v.boolean(),  // has this been used in a training run yet?
    trainingRunId: v.optional(v.string()),  // ID of the training run that used this
  })
    .index("by_userCorrected", ["userCorrected"])
    .index("by_usedForTraining", ["usedForTraining"])
    .index("by_timestamp", ["timestamp"])
    .index("by_imageHash", ["imageHash"]),
});

export default schema;
