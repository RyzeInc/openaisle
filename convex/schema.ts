import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { promotionFields, receiptLineFields, tagDetailFields } from "./lib/priceFields";
import { beanAvatarFields } from "./lib/avatars";

/**
 * OpenAisle data model — Market Architecture
 *
 * See MARKET_ARCHITECTURE.md for the full conceptual framework.
 *
 * Layers:
 *   L1  Raw Data / Primitive Inputs    → priceObservations, products, stores
 *   L2  Product Identity               → productCategories, catalogItems, productCatalogLinks
 *   L3  Economic Normalization          → unitPriceCents, priceBasis, sizeMin/sizeMax
 *   L4  Market Microstructure           → storeMicrostructure, marketRegions, confidence scoring
 *   L5  Behavioral / Relational         → substitutionClusters, substitutionClusterMembers
 *   L6  Market Indices                  → priceIndices, priceIndexHistory
 *   L7  Synthetic Instruments           → (computed from L6, future)
 */
const schema = defineSchema({
  // ---- identity / profile (pseudonymous) ----
  users: defineTable({
    clerkUserId: v.string(),
    // Optional: set later once phone-first auth is in place.
    phoneHash: v.optional(v.string()),
    createdAt: v.number(),
    status: v.union(v.literal("active"), v.literal("restricted"), v.literal("banned")),
    /**
     * Access level. Absent is treated as "member" so existing rows need no
     * migration. Admin grants are also possible without touching the database
     * via the ADMIN_CLERK_USER_IDS deployment env var — see lib/auth.ts.
     */
    role: v.optional(v.union(v.literal("admin"), v.literal("member"))),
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

    // ── Phase 2: Observer reputation (confidence scoring) ──
    // Populated as corroboration data accumulates; drives observer weight in confidence formula.
    priceAccuracyScore: v.optional(v.number()),      // 0–1, computed from corroboration history
    totalObservations: v.optional(v.number()),        // lifetime price observations submitted
    corroboratedObservations: v.optional(v.number()), // observations later confirmed by others
    disputedObservations: v.optional(v.number()),     // observations contradicted by others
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

    // ── N8: Chain metadata for UI display & chain-level defaults ──
    logoUrl: v.optional(v.string()),                      // Chain logo image URL
    websiteUrl: v.optional(v.string()),                   // Chain website
    defaultPricingTier: v.optional(v.union(
      v.literal("premium"),
      v.literal("mainstream"),
      v.literal("value"),
      v.literal("discount"),
      v.literal("online")
    )),

    createdAt: v.number(),
  }).index("by_slug", ["slug"]),

  stores: defineTable({
    chainId: v.id("storeChains"),
    name: v.string(),
    displayName: v.optional(v.string()), // Custom display name for admin-curated naming
    // "chain_default" = chain-wide placeholder, "location" = real GPS store
    kind: v.union(v.literal("chain_default"), v.literal("location")),
    address: v.optional(v.string()),
    city: v.optional(v.string()),                // Discrete city for region auto-assignment
    county: v.optional(v.string()),              // County name ("Leon", "Marion") — geo rollup tier
    metroArea: v.optional(v.string()),           // CBSA/metro ("Tallahassee, FL") — geo rollup tier
    state: v.optional(v.string()),               // State code ("FL", "TX")
    zipCode: v.optional(v.string()),             // ZIP code — matches marketRegions.zipCodes
    lat: v.optional(v.number()),
    lng: v.optional(v.number()),
    hidden: v.optional(v.boolean()), // Hidden stores don't show in the app
    phone: v.optional(v.string()),
    /** The shopper who added it from a receipt, and the chain's own number for it. */
    addedBy: v.optional(v.string()),
    storeNumber: v.optional(v.string()),
    /** Times we've looked for where it is and not found it (placeStores.ts). */
    placeTries: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_chain", ["chainId"])
    // Geographic rollup tiers. Price comparison is dimensional: the same
    // observation is sliced by nation → state → county → city → store, and
    // independently by chain / brand / product. These indexes keep each
    // rollup an indexed read instead of a full scan.
    .index("by_state", ["state"])
    .index("by_state_county", ["state", "county"])
    .index("by_state_city", ["state", "city"])
    .index("by_chain_state", ["chainId", "state"])
    .index("by_kind", ["kind"])
    .index("by_zipCode", ["zipCode"]),            // C2: region auto-assignment lookups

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
    /** How the brand was written before lib/brands.ts gave it one name. */
    brandAsListed: v.optional(v.string()),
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
      v.union(v.literal("openfoodfacts"), v.literal("upcitemdb"), v.literal("manual"), v.literal("seed"))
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
    /** The shopper whose photo `imageUrl` is, when it came from one. */
    photoAddedBy: v.optional(v.string()),
    photoAddedAt: v.optional(v.number()),

    // ── Kept as our own, so nobody else has to be asked again ──
    /** A shopper chose the name, so a listing never replaces it. */
    namedByShopper: v.optional(v.boolean()),
    /** When the public databases answered about this one, listed or not. */
    askedOutsideAt: v.optional(v.number()),
    /** Our copy of a public photo. `imageUrlOriginal` says where it's from. */
    photoCopyId: v.optional(v.id("_storage")),
    photoCopyTries: v.optional(v.number()),

    // Search text for full-text search (name + brand combined)
    searchText: v.optional(v.string()),

    // ── I5: Denormalized primary concept link (avoids joining through productCatalogLinks) ──
    primaryCatalogItemId: v.optional(v.id("catalogItems")),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_upc", ["upc"])
    .index("by_moderation", ["moderationStatus"])
    .index("by_catalogItem", ["primaryCatalogItemId"])  // I5: concept-level lookups
    .searchIndex("search_products", {
      searchField: "searchText",
      filterFields: ["brand", "productType"],
    }),

  /** Names from a store's own list, for reading receipts. See lib/knownNames.ts. */
  knownNames: defineTable({
    key: v.string(),
    chainKey: v.string(),
    name: v.string(),
    brand: v.optional(v.string()),
    sizeText: v.optional(v.string()),
    upc: v.optional(v.string()),
    /** Who said that's its barcode. A shopper who scanned it outranks a listing. */
    upcFrom: v.optional(v.union(v.literal("openfoodfacts"), v.literal("shopper"))),
    searchText: v.string(),
    addedAt: v.number(),
  })
    .index("by_key", ["key"])
    .index("by_upc", ["upc"])
    .searchIndex("search_names", { searchField: "searchText" }),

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
    promotionEffectiveCents: v.optional(v.number()), // what one costs with the deal; priceCents is without it
    promotion: v.optional(promotionFields), // the deal's terms: how many, how much, until when

    // Everything else the shelf tag printed
    tagDetails: v.optional(tagDetailFields),

    // Match confidence
    matchConfidence: v.optional(v.union(v.literal("high"), v.literal("medium"), v.literal("low"))),
    matchMethod: v.optional(v.string()), // "shelf_tag", "barcode", "manual", "receipt_ocr"

    // Evidence
    evidencePhotoUrl: v.optional(v.string()),
    evidencePhotoStorageId: v.optional(v.id("_storage")), // Convex storage ref for photo

    source: v.union(v.literal("scan"), v.literal("manual"), v.literal("receipt_scan")),
    observedAt: v.number(),

    // ── Gap 4 fix: Size snapshot at time of observation (shrinkflation detection) ──
    // Captures the product's package size AS OF this observation so historical
    // unit-price recalculation remains accurate even if the product later shrinks.
    observedSizeText: v.optional(v.string()),               // "52 oz", "1 gallon", etc.
    observedSizeNumeric: v.optional(v.number()),            // 52 (parsed)
    observedSizeUnit: v.optional(v.string()),               // "oz", "lb", "ml", "ct"

    // ── Phase 2: Confidence & Liquidity scoring ──
    // Written at insert time (snapshot) or back-filled by recalculation jobs.
    confidenceScore: v.optional(v.number()),                // 0–1 composite quality score
    corroborationCount: v.optional(v.number()),             // # independent confirmations of this price
    observerReputationAtTime: v.optional(v.number()),       // snapshot of observer rep at write time
    dataQualityFlags: v.optional(v.array(v.string())),      // ["photo_verified","ocr_high_conf","barcode_match"]

    // ── N7: Archival / data lifecycle ──
    archivedAt: v.optional(v.number()),                     // Epoch ms — set when observation is archived; queries filter on absence

    /** The save it came from. Sent again, it replaces instead of adding. */
    saveId: v.optional(v.string()),
  })
    .index("by_saveId", ["saveId"])
    .index("by_store_product_time", ["storeId", "productId", "observedAt"])
    .index("by_store_catalog_time", ["storeId", "catalogItemId", "observedAt"])
    .index("by_owner", ["ownerKey"])
    .index("by_product_time", ["productId", "observedAt"])    // Phase 4: time-series per product
    .index("by_catalog_time", ["catalogItemId", "observedAt"]),  // C4: concept-level cross-store queries
    // Note: by_store_product_time already serves Phase 3 store microstructure queries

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
    promotion: v.optional(promotionFields),

    // Confidence (original field from scan)
    matchConfidence: v.optional(v.union(v.literal("high"), v.literal("medium"), v.literal("low"))),

    observedAt: v.number(),
    updatedAt: v.number(),

    // ── Phase 2: Computed confidence & freshness (written by recalculation job) ──
    freshnessScore: v.optional(v.number()),       // 0–1, exponential decay from observedAt
    confidenceScore: v.optional(v.number()),      // 0–1, composite of freshness+evidence+corroboration+reputation
    observationCount: v.optional(v.number()),     // total observations backing this price
    lastCorroborated: v.optional(v.number()),     // epoch ms — last time another user confirmed

    // ── Phase 4: Relative pricing (written by index computation job) ──
    priceVsCategory: v.optional(v.number()),      // +0.05 = 5% above category avg (unit price basis)
    priceVsRegion: v.optional(v.number()),        // +0.03 = 3% above regional avg

    // ── I6: Denormalized concept link for concept-level store queries ──
    catalogItemId: v.optional(v.id("catalogItems")),
  })
    .index("by_store_product", ["storeId", "productId"])
    .index("by_product", ["productId"])
    .index("by_store_updated", ["storeId", "updatedAt"])
    .index("by_store_catalog", ["storeId", "catalogItemId"])  // I6: concept-level store lookups
    .index("by_store_confidence", ["storeId", "confidenceScore"])  // N1: sort by reliability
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

  // avatarCosmetics and userCosmetics belong to the retired unlockable cosmetics.
  // Nothing reads or writes them; they stay so existing rows still validate.
  avatarCosmetics: defineTable({
    slug: v.string(), // "crown_gold", "halo_green", etc.
    name: v.string(),
    description: v.string(),
    type: v.union(
      v.literal("frame"), // profile frame/border
      v.literal("background"), // avatar background color/pattern
      v.literal("accessory"), // hat, glasses, etc.
      v.literal("effect"), // sparkle, glow, etc.
      v.literal("bottom"),
      v.literal("top"),
      v.literal("hair"),
      v.literal("face"),
      v.literal("eyes"),
      v.literal("hat"),
      v.literal("left_hand"),
      v.literal("right_hand")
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

  /**
   * One avatar per user. Version 2 is a Bean look: each number is a position in
   * the catalog lists in lib/beanAvatar.ts. Version 1 is the retired format. It
   * is converted when read; once avatarCustomization:migrateLegacy has run
   * everywhere, version 1 can be dropped from this union.
   */
  avatarLoadouts: defineTable(
    v.union(
      v.object({
        userId: v.id("users"),
        schemaVersion: v.literal(2),
        ...beanAvatarFields,
        updatedAt: v.number(),
      }),
      v.object({
        userId: v.id("users"),
        schemaVersion: v.literal(1),
        parts: v.object({
          background: v.string(),
          bottom: v.string(),
          top: v.string(),
          hair: v.string(),
          face: v.string(),
          eyes: v.string(),
          hat: v.string(),
          left_hand: v.string(),
          right_hand: v.string(),
        }),
        colors: v.object({
          body: v.string(),
          eyes: v.string(),
          hair: v.string(),
          facial_hair: v.string(),
          pants_primary: v.string(),
          shirt_primary: v.string(),
          shirt_secondary: v.string(),
          shoes: v.string(),
        }),
        updatedAt: v.number(),
      })
    )
  ).index("by_user", ["userId"]),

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

    // ── I3: Basket type — personal shopping vs system benchmarks ──
    basketType: v.optional(v.union(
      v.literal("personal"),      // User's personal shopping basket (default)
      v.literal("template"),      // Shared community template
      v.literal("benchmark")      // System-defined benchmark (e.g., "Essential Staples")
    )),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_owner", ["ownerKey"])
    .index("by_type", ["basketType"]),                       // I3: list benchmarks/templates

  basketItems: defineTable({
    basketId: v.id("baskets"),
    productId: v.optional(v.id("products")),
    catalogItemId: v.optional(v.id("catalogItems")),
    /**
     * "Eggs": any product that fits will do (see lib/basket/wanted.ts). With a
     * productId as well, the shopper chose that one, and can go back to any.
     */
    wanted: v.optional(v.string()),
    quantity: v.number(),
    // For produce/variable weight: "lb", "ea", etc.
    quantityUnit: v.optional(v.string()),
    // For variable-weight items added from a $/lb price
    estimatedWeight: v.optional(v.number()), // e.g., 2.3 lbs
    
    // User preferences for "canonical intent" basket
    preferredBrand: v.optional(v.string()),
    allowSubstitute: v.optional(v.boolean()), // default true
    allowDifferentSize: v.optional(v.boolean()), // default true

    // ── I7: Link to substitution cluster for intelligent basket comparison ──
    substitutionClusterId: v.optional(v.id("substitutionClusters")),
    
    addedAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_basket", ["basketId"])
    .index("by_basket_product", ["basketId", "productId"]),

  // ════════════════════════════════════════════════════════════════════════
  // MARKET ARCHITECTURE TABLES — See MARKET_ARCHITECTURE.md
  // All fields optional where possible so data starts collecting before
  // computation logic is implemented.
  // ════════════════════════════════════════════════════════════════════════

  // ── Phase 1: Substitution Intelligence ──────────────────────────────────
  // Clusters group products that can substitute for each other.
  // Seeded from catalogItems, refined by admin curation and behavioral data.
  substitutionClusters: defineTable({
    name: v.string(),                                     // "Ultra-Filtered Chocolate Milk ~52oz"
    categoryId: v.optional(v.id("productCategories")),     // primary category
    catalogItemId: v.optional(v.id("catalogItems")),       // if cluster maps 1:1 to a catalog concept

    clusterType: v.union(
      v.literal("direct"),          // Same product different brands (fairlife ↔ Horizon)
      v.literal("cross_brand"),     // Same category different tiers (name brand ↔ store brand)
      v.literal("cross_category")   // Different categories (dairy milk ↔ oat milk)
    ),

    // Size/unit window for membership eligibility
    sizeMin: v.optional(v.number()),
    sizeMax: v.optional(v.number()),
    sizeUnit: v.optional(v.string()),  // "oz", "lb", "ct"

    // Quality tier (relevant for cross_brand clusters)
    qualityTier: v.optional(v.union(
      v.literal("premium"),
      v.literal("standard"),
      v.literal("value")
    )),

    keywords: v.optional(v.array(v.string())),
    description: v.optional(v.string()),
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_category", ["categoryId"])
    .index("by_catalogItem", ["catalogItemId"])
    .index("by_type", ["clusterType"])
    .index("by_active", ["isActive"]),                       // N5: list only active clusters

  // Members of a substitution cluster — products or catalog items
  substitutionClusterMembers: defineTable({
    clusterId: v.id("substitutionClusters"),

    // Exactly one of these should be set
    productId: v.optional(v.id("products")),
    catalogItemId: v.optional(v.id("catalogItems")),

    isPrimary: v.boolean(),             // The "reference" item in cluster
    qualityScore: v.optional(v.number()), // 0–1 quality rating within cluster
    pricePositionHint: v.optional(v.union(
      v.literal("premium"),
      v.literal("mid"),
      v.literal("value")
    )),

    // Computed by correlation job (Phase 5)
    priceCorrelation: v.optional(v.number()), // –1 to 1, how closely prices move together

    sortOrder: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_cluster", ["clusterId"])
    .index("by_product", ["productId"])
    .index("by_catalog", ["catalogItemId"]),

  // ── Phase 3: Store Microstructure ───────────────────────────────────────
  // One row per store — computed periodically from priceObservations.
  // Initially empty; populated once enough data exists per store.
  storeMicrostructure: defineTable({
    storeId: v.id("stores"),

    // Pricing behavior classification (can be admin-set or auto-classified)
    pricingTier: v.optional(v.union(
      v.literal("premium"),       // Whole Foods, Sprouts
      v.literal("mainstream"),    // Publix, Kroger
      v.literal("value"),         // Walmart, Target
      v.literal("discount"),      // Aldi, Lidl
      v.literal("online")         // Instacart, delivery apps ("dark pools")
    )),
    pricingTierSource: v.optional(v.union(
      v.literal("admin"),         // Manually set by admin
      v.literal("computed")       // Auto-classified from data
    )),

    // Observed behavior metrics — all computed, nullable until first calculation
    avgPriceVsMarket: v.optional(v.number()),        // +0.08 = 8% above regional avg
    priceVolatility: v.optional(v.number()),          // stddev of price changes
    promotionFrequency: v.optional(v.number()),       // promos per product per month
    promotionDepth: v.optional(v.number()),           // avg % off during promo (0.20 = 20%)

    // Data quality metrics for this store
    observationCount: v.optional(v.number()),         // total observations
    uniqueProductCount: v.optional(v.number()),       // distinct products observed
    avgObservationAgeHours: v.optional(v.number()),   // mean hours since observation
    coverageScore: v.optional(v.number()),            // 0–1, % of common items with recent data
    dataLiquidityScore: v.optional(v.number()),       // 0–1, composite observation density + freshness

    // Temporal patterns (populated as enough weekly data accumulates)
    adCycleDay: v.optional(v.string()),               // "wednesday", "sunday", etc.
    markdownPatterns: v.optional(v.string()),          // JSON — time-of-day/day-of-week patterns
    seasonalPatterns: v.optional(v.string()),          // JSON — monthly/seasonal trends

    computedAt: v.number(),
  })
    .index("by_store", ["storeId"])
    .index("by_tier", ["pricingTier"]),

  // ── Phase 4: Market Regions ─────────────────────────────────────────────
  // Geographic market definitions for regional index computation.
  marketRegions: defineTable({
    name: v.string(),                                    // "Orlando Metro"
    slug: v.string(),                                    // "orlando-metro"

    regionType: v.union(
      v.literal("metro"),        // Metropolitan Statistical Area
      v.literal("state"),
      v.literal("zipCluster"),   // Group of zip codes
      v.literal("custom")
    ),

    // Center + radius definition (for metro/custom)
    centerLat: v.optional(v.number()),
    centerLng: v.optional(v.number()),
    radiusMiles: v.optional(v.number()),

    // Explicit boundary lists (for zipCluster/state)
    zipCodes: v.optional(v.array(v.string())),
    stateCode: v.optional(v.string()),                   // "FL", "TX"

    // Metadata
    population: v.optional(v.number()),
    storeCount: v.optional(v.number()),                  // # of stores in region (computed)
    isActive: v.boolean(),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
  })
    .index("by_slug", ["slug"])
    .index("by_type", ["regionType"]),

  // Links stores to the market regions they belong to (many-to-many)
  storeRegionMemberships: defineTable({
    storeId: v.id("stores"),
    regionId: v.id("marketRegions"),
    createdAt: v.number(),
  })
    .index("by_store", ["storeId"])
    .index("by_region", ["regionId"])
    .index("by_store_region", ["storeId", "regionId"]),      // N6: duplicate prevention

  // ── Phase 4 & 6: Price Indices ──────────────────────────────────────────
  // Computed aggregate indices — category, brand, store, region, basket, benchmark.
  priceIndices: defineTable({
    name: v.string(),                                    // "Orlando Metro Dairy Index"
    slug: v.string(),                                    // "orlando-metro-dairy"

    indexType: v.union(
      v.literal("category"),     // All items in a category
      v.literal("brand"),        // All items from a brand
      v.literal("store"),        // All items at a store vs market
      v.literal("region"),       // All items in a geographic region
      v.literal("basket"),       // User-defined basket
      v.literal("benchmark")     // Synthetic benchmark (OGPI, Essential Staples, etc.)
    ),

    // Scope filters — which combination defines this index
    categoryId: v.optional(v.id("productCategories")),
    brandName: v.optional(v.string()),
    storeId: v.optional(v.id("stores")),
    chainId: v.optional(v.id("storeChains")),
    regionId: v.optional(v.id("marketRegions")),
    basketId: v.optional(v.id("baskets")),

    // Latest computed snapshot
    currentValue: v.number(),                            // Index value (cents or base-100)
    previousValue: v.optional(v.number()),               // Prior period value
    changePercent: v.optional(v.number()),               // Period-over-period % change
    changeDirection: v.optional(v.union(
      v.literal("up"), v.literal("down"), v.literal("flat")
    )),

    // Quality metrics for the index itself
    observationCount: v.number(),                        // # data points in calculation
    productCount: v.optional(v.number()),                // # distinct products in index
    storeCount: v.optional(v.number()),                  // # distinct stores in index
    avgDataAgeHours: v.number(),                         // mean hours since observations
    confidenceScore: v.number(),                         // 0–1 index reliability
    coveragePercent: v.optional(v.number()),              // % of expected items with data

    // Volatility (populated once enough history exists)
    volatility7d: v.optional(v.number()),
    volatility30d: v.optional(v.number()),

    computedAt: v.number(),
    createdAt: v.number(),
  })
    .index("by_slug", ["slug"])
    .index("by_type", ["indexType"])
    .index("by_category_region", ["categoryId", "regionId"])
    .index("by_region", ["regionId"])
    .index("by_chain", ["chainId"])
    .index("by_basket", ["basketId"])                        // N3: basket-type index lookup
    .index("by_store", ["storeId"]),                         // N3: store-type index lookup

  // Historical snapshots for time-series charts and trend analysis
  priceIndexHistory: defineTable({
    indexId: v.id("priceIndices"),
    value: v.number(),
    observationCount: v.number(),
    confidenceScore: v.number(),
    periodStart: v.number(),                             // Epoch ms — start of period
    periodType: v.union(
      v.literal("daily"),
      v.literal("weekly"),
      v.literal("monthly")
    ),
    computedAt: v.number(),
  })
    .index("by_index_period", ["indexId", "periodStart"])
    .index("by_index_type_period", ["indexId", "periodType", "periodStart"]),

  // ── Phase 3/5: Price Change Events ──────────────────────────────────────
  // Immutable log of detected price changes — feeds volatility, shrinkflation,
  // promotion analysis, and temporal pattern detection.
  priceChangeEvents: defineTable({
    productId: v.id("products"),
    storeId: v.id("stores"),

    // The change
    previousPriceCents: v.number(),
    newPriceCents: v.number(),
    changeCents: v.number(),                             // signed (+/-)
    changePercent: v.number(),                           // signed (+/-)

    // Unit price equivalent (for cross-product comparison)
    previousUnitPriceCents: v.optional(v.number()),
    newUnitPriceCents: v.optional(v.number()),

    // Classification (populated by analysis job or immediately on insert)
    changeType: v.optional(v.union(
      v.literal("regular"),          // Normal price adjustment
      v.literal("promotion_start"),  // Price dropped — promo began
      v.literal("promotion_end"),    // Price rose — promo ended
      v.literal("shrinkflation"),    // Same price, smaller package (detected separately)
      v.literal("new_product"),      // First observation (no previous)
      v.literal("correction")        // Data quality fix
    )),

    // ── I1: Concept-level tracking (avoids 2-hop join through productCatalogLinks) ──
    catalogItemId: v.optional(v.id("catalogItems")),

    // References
    newObservationId: v.optional(v.id("priceObservations")),
    previousObservationId: v.optional(v.id("priceObservations")),

    detectedAt: v.number(),
  })
    .index("by_product_time", ["productId", "detectedAt"])
    .index("by_store_time", ["storeId", "detectedAt"])
    .index("by_type", ["changeType", "detectedAt"])
    .index("by_catalog_time", ["catalogItemId", "detectedAt"]),  // I1: concept-level queries

  // ── Gap 1: Price Alert Subscriptions ─────────────────────────────────────
  // Users subscribe to price movements on products, categories, or baskets.
  // Alert engine evaluates these on each new observation or index recomputation.
  priceAlertSubscriptions: defineTable({
    ownerKey: v.string(),                                  // userId or deviceId

    alertType: v.union(
      v.literal("price_drop"),       // Notify when price drops below threshold
      v.literal("price_change"),     // Notify on any significant change (up or down)
      v.literal("back_in_stock"),    // Notify when a product reappears at a store
      v.literal("sale_detected"),    // Notify when promotion detected
      v.literal("basket_change")     // Notify when basket total changes significantly
    ),

    // Scope — at least one must be set
    productId: v.optional(v.id("products")),
    catalogItemId: v.optional(v.id("catalogItems")),
    categoryId: v.optional(v.id("productCategories")),
    basketId: v.optional(v.id("baskets")),
    storeId: v.optional(v.id("stores")),                   // Limit to specific store (optional)
    regionId: v.optional(v.id("marketRegions")),            // Limit to region (optional)

    // Threshold
    thresholdCents: v.optional(v.number()),                 // "Notify me when below 499"
    thresholdPercent: v.optional(v.number()),               // "Notify me on >10% change"

    // Delivery
    channel: v.union(
      v.literal("in_app"),
      v.literal("push"),
      v.literal("email")
    ),

    isActive: v.boolean(),
    lastTriggeredAt: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
  })
    .index("by_owner", ["ownerKey"])
    .index("by_product", ["productId"])
    .index("by_catalog", ["catalogItemId"])
    .index("by_basket", ["basketId"])
    .index("by_store", ["storeId"])                           // I2: alert engine per-store lookups
    .index("by_category", ["categoryId"]),                    // N2: category-scoped alert lookups

  // ── Gap 1 (cont): Price Alert Events ────────────────────────────────────
  // Generated notifications — one row per triggered alert.
  priceAlertEvents: defineTable({
    subscriptionId: v.id("priceAlertSubscriptions"),
    ownerKey: v.string(),

    // What triggered it
    triggerType: v.string(),                               // matches alertType from subscription
    productId: v.optional(v.id("products")),
    storeId: v.optional(v.id("stores")),
    observationId: v.optional(v.id("priceObservations")),

    // The data at time of trigger
    previousPriceCents: v.optional(v.number()),
    newPriceCents: v.optional(v.number()),
    changeCents: v.optional(v.number()),
    changePercent: v.optional(v.number()),
    message: v.string(),                                   // Human-readable: "Fairlife milk dropped to $3.99 at Walmart"

    // Delivery status
    status: v.union(
      v.literal("pending"),
      v.literal("delivered"),
      v.literal("read"),
      v.literal("dismissed")
    ),
    deliveredAt: v.optional(v.number()),
    readAt: v.optional(v.number()),

    createdAt: v.number(),
  })
    .index("by_owner_status", ["ownerKey", "status"])
    .index("by_owner_time", ["ownerKey", "createdAt"])
    .index("by_subscription", ["subscriptionId"]),

  // ── Gap 3: Observation Disputes ─────────────────────────────────────────
  // When a user reports a different price for the same product+store,
  // this creates a structured dispute record linking the two observations.
  // Drives corroboration scoring and observer reputation.
  observationDisputes: defineTable({
    // The observation being challenged
    challengedObservationId: v.id("priceObservations"),
    // The new observation that contradicts it
    challengerObservationId: v.id("priceObservations"),

    challengerOwnerKey: v.string(),
    challengedOwnerKey: v.string(),

    // The price discrepancy
    challengedPriceCents: v.number(),
    challengerPriceCents: v.number(),
    discrepancyCents: v.number(),                          // absolute difference
    discrepancyPercent: v.number(),                        // absolute % difference

    // Resolution
    status: v.union(
      v.literal("open"),             // Awaiting more data
      v.literal("confirmed"),        // Challenger was right (majority/newer data agrees)
      v.literal("rejected"),         // Original was right
      v.literal("ambiguous"),        // Can't determine — both could be valid (e.g., promo timing)
      v.literal("expired")           // Too old to matter
    ),
    resolvedAt: v.optional(v.number()),
    resolutionMethod: v.optional(v.union(
      v.literal("auto_corroboration"),  // Another user confirmed one side
      v.literal("auto_consensus"),      // Statistical consensus
      v.literal("auto_expiry"),         // Time-based expiry
      v.literal("admin")                // Manual admin resolution
    )),
    resolutionNote: v.optional(v.string()),

    createdAt: v.number(),
  })
    .index("by_challenged", ["challengedObservationId"])
    .index("by_challenger", ["challengerObservationId"])
    .index("by_status", ["status", "createdAt"])
    .index("by_challenged_owner", ["challengedOwnerKey"])
    .index("by_challenger_owner", ["challengerOwnerKey"]),    // C3: challenger can view their filed disputes

  // ── Gap 5: Product Attributes (faceted) ─────────────────────────────────
  // Structured key-value attributes for cross-cutting product dimensions.
  // Enables queries like "organic premium on milk" or "convenience tax on pre-cut fruit."
  // Stored as separate rows (not embedded in products) so attributes can be
  // added/corrected independently and queried by key across all products.
  productAttributes: defineTable({
    productId: v.id("products"),

    // Attribute identity
    key: v.string(),                                       // "organic", "fat_percent", "cut_type", "gluten_free"
    value: v.string(),                                     // "true", "2", "pre-cut", "yes"
    valueNumeric: v.optional(v.number()),                   // Parsed numeric (2.0 for fat_percent)

    // Attribute metadata
    attributeGroup: v.optional(v.string()),                 // "dietary", "quality", "convenience", "size"
    source: v.optional(v.union(
      v.literal("openfoodfacts"),  // Imported from OFF
      v.literal("manual"),         // Admin-set
      v.literal("inferred")        // ML or rule-based
    )),

    confidence: v.optional(v.number()),                     // 0–1 for inferred attributes
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
  })
    .index("by_product", ["productId"])
    .index("by_key", ["key", "value"])
    .index("by_product_key", ["productId", "key"])
    .index("by_group", ["attributeGroup"]),                   // N4: browse attributes by group

  // ── Gap 6: Computation Jobs ─────────────────────────────────────────────
  // Tracks periodic computation jobs (confidence recalc, index computation,
  // store microstructure, etc.) so we know what was computed when, can
  // skip re-computation of fresh data, and debug failures.
  computationJobs: defineTable({
    jobType: v.union(
      v.literal("confidence_recalc"),     // Phase 2: Recalculate confidence scores
      v.literal("store_microstructure"),   // Phase 3: Store behavior analysis
      v.literal("category_index"),         // Phase 4: Category index computation
      v.literal("brand_index"),            // Phase 4: Brand index
      v.literal("region_index"),           // Phase 4: Regional index
      v.literal("basket_index"),           // Phase 4: Basket index
      v.literal("benchmark_index"),        // Phase 5: Synthetic benchmarks (OGPI etc)
      v.literal("dispute_resolution"),     // Phase 2: Auto-resolve disputes
      v.literal("alert_evaluation"),       // Phase 5: Check alert subscriptions
      v.literal("shrinkflation_scan"),     // Phase 3: Detect size changes
      v.literal("correlation_update")      // Phase 5: Substitution price correlations
    ),

    status: v.union(
      v.literal("pending"),
      v.literal("running"),
      v.literal("completed"),
      v.literal("failed")
    ),

    // Scope — which slice of data this job processed
    scopeStoreId: v.optional(v.id("stores")),
    scopeRegionId: v.optional(v.id("marketRegions")),
    scopeCategoryId: v.optional(v.id("productCategories")),
    scopeIndexId: v.optional(v.id("priceIndices")),

    // Timing
    startedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),
    durationMs: v.optional(v.number()),

    // Results summary
    itemsProcessed: v.optional(v.number()),
    itemsUpdated: v.optional(v.number()),
    errorCount: v.optional(v.number()),
    errorMessage: v.optional(v.string()),

    // Trigger
    triggeredBy: v.union(
      v.literal("cron"),            // Scheduled job
      v.literal("observation"),     // Triggered by new price observation
      v.literal("admin"),           // Manual admin trigger
      v.literal("system")           // System-initiated (e.g., on deploy)
    ),

    createdAt: v.number(),

    // ── N7: Data lifecycle / TTL ──
    ttlExpiresAt: v.optional(v.number()),                   // Epoch ms — cleanup job deletes rows past this
  })
    .index("by_type_status", ["jobType", "status"])
    .index("by_type_time", ["jobType", "createdAt"])
    .index("by_status", ["status"])
    .index("by_ttl", ["ttlExpiresAt"]),                       // N7: cleanup job scans for expired rows

  // ── C1: Price Index Compositions ────────────────────────────────────────
  // Defines WHAT goes into a price index — the "recipe" or constituents list.
  // Without this, computation jobs have no way to know which products/categories
  // make up a benchmark index like "Essential Staples" or a category index.
  priceIndexCompositions: defineTable({
    indexId: v.id("priceIndices"),

    // Exactly one of these defines the constituent:
    catalogItemId: v.optional(v.id("catalogItems")),        // Specific concept ("whole milk 1 gal")
    categoryId: v.optional(v.id("productCategories")),      // Entire category ("dairy")
    productId: v.optional(v.id("products")),                // Specific UPC product

    // Weight in the index (all weights within an index should sum to 1.0)
    weight: v.number(),                                      // 0.0–1.0 contribution to index value

    // Optional override for how this constituent's price is aggregated
    aggregationMethod: v.optional(v.union(
      v.literal("median"),          // Median price across stores (default, robust)
      v.literal("mean"),            // Simple average
      v.literal("min"),             // Cheapest available
      v.literal("weighted_mean")    // Weighted by observation count
    )),

    sortOrder: v.optional(v.number()),
    createdAt: v.number(),
    updatedAt: v.optional(v.number()),
  })
    .index("by_index", ["indexId"])
    .index("by_catalog", ["catalogItemId"])
    .index("by_category", ["categoryId"]),

  // ── I4: User Substitution Decisions ─────────────────────────────────────
  // Records when a user accepts, rejects, or ignores a suggested substitute.
  // Critical behavioral signal for refining substitution cluster weights
  // and quality scores (Level 5 "User Choice Data").
  userSubstitutionDecisions: defineTable({
    ownerKey: v.string(),                                    // userId or deviceId

    // The substitution offered
    originalProductId: v.id("products"),                     // What user originally wanted
    suggestedProductId: v.id("products"),                    // What was suggested as substitute
    clusterId: v.optional(v.id("substitutionClusters")),     // Which cluster powered the suggestion

    // The decision
    decision: v.union(
      v.literal("accepted"),         // User chose the substitute
      v.literal("rejected"),         // User declined — kept original or chose nothing
      v.literal("ignored")           // User didn't interact (implicit signal)
    ),

    // Where the suggestion was shown
    context: v.union(
      v.literal("basket"),           // Basket comparison view
      v.literal("search"),           // Search results
      v.literal("product_page"),     // Product detail page
      v.literal("checkout")          // Checkout flow
    ),

    // Price context at time of decision
    originalPriceCents: v.optional(v.number()),
    suggestedPriceCents: v.optional(v.number()),
    storeId: v.optional(v.id("stores")),

    createdAt: v.number(),
  })
    .index("by_owner", ["ownerKey", "createdAt"])
    .index("by_cluster", ["clusterId", "createdAt"])
    .index("by_original_product", ["originalProductId"])
    .index("by_suggested_product", ["suggestedProductId"])
    .index("by_decision", ["decision", "createdAt"]),

  // ── I8: Admin Audit Log ─────────────────────────────────────────────────
  // Immutable log of admin curation actions on market architecture tables.
  // Provides accountability for manual overrides on substitution clusters,
  // dispute resolutions, region definitions, product attributes, etc.
  adminAuditLog: defineTable({
    adminUserId: v.id("users"),                              // Which admin performed the action

    action: v.string(),                                      // "set_pricing_tier", "resolve_dispute", "curate_cluster", etc.
    targetTable: v.string(),                                 // "substitutionClusters", "observationDisputes", etc.
    targetId: v.string(),                                    // _id of the affected document (as string for flexibility)

    // Change details
    previousValue: v.optional(v.string()),                   // JSON-serialized previous state (relevant fields only)
    newValue: v.optional(v.string()),                        // JSON-serialized new state
    note: v.optional(v.string()),                            // Admin's reason/note for the change

    createdAt: v.number(),
  })
    .index("by_admin", ["adminUserId", "createdAt"])
    .index("by_target", ["targetTable", "targetId"])
    .index("by_action", ["action", "createdAt"]),

  // ════════════════════════════════════════════════════════════════════════
  // END MARKET ARCHITECTURE TABLES
  // ════════════════════════════════════════════════════════════════════════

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
    
    // Google Drive storage (replaces base64 for image retrieval)
    driveFileId: v.optional(v.string()),       // Google Drive file ID
    driveUrl: v.optional(v.string()),           // Direct viewable URL
    driveViewLink: v.optional(v.string()),      // Browser view link
    imageCategory: v.optional(v.string()),      // "price-tag" or "receipt"

    // ---- FULL STRUCTURED LABEL (the actual training target) ----
    // Without these, a scan is only worth a single scalar price and can never
    // train a model that understands unit price / basis / promo / size.
    // JSON-serialized ShelfLabelData as predicted by the model:
    labelJson: v.optional(v.string()),
    // JSON-serialized ShelfLabelData after user correction — this is the
    // GOLD label. When present it supersedes labelJson for training.
    correctedLabelJson: v.optional(v.string()),
    // Which fields the user actually changed, e.g. ["displayPrice","unitBasis"]
    correctedFields: v.optional(v.array(v.string())),

    // Provenance — lets us weight/filter the dataset and measure model drift
    scanType: v.optional(v.string()),       // price | failed-price-extraction | empty-ocr | error | receipt
    provider: v.optional(v.string()),       // groq-qwen | local-onnx | manual | seed-corpus
    latencyMs: v.optional(v.number()),
    imageWidth: v.optional(v.number()),
    imageHeight: v.optional(v.number()),

    // Status
    timestamp: v.number(),
    usedForTraining: v.boolean(),  // has this been used in a training run yet?
    trainingRunId: v.optional(v.string()),  // ID of the training run that used this
  })
    .index("by_userCorrected", ["userCorrected"])
    .index("by_usedForTraining", ["usedForTraining"])
    .index("by_timestamp", ["timestamp"])
    .index("by_imageHash", ["imageHash"])
    .index("by_imageCategory", ["imageCategory"])
    .index("by_scanType", ["scanType"]),

  /**
   * One row per scanned receipt — the receipt-level record.
   *
   * Price observations capture WHAT something cost; this captures the
   * transaction it came from: which store, where, when, what the receipt
   * itself claimed as totals. Without it, a receipt scan is just a pile of
   * loose prices with no provenance and no way to audit a bad import.
   *
   * The geographic columns are denormalized from the receipt text itself
   * (chains print city/state/zip), which is what makes cross-city / county /
   * state price comparison possible even for stores we have no record of yet.
   */
  receipts: defineTable({
    ownerKey: v.string(),
    storeId: v.optional(v.id("stores")),
    batchId: v.string(),            // ties this receipt to its priceObservations

    // ── Store identity as printed ──────────────────────────────────────
    storeName: v.optional(v.string()),
    storeNumber: v.optional(v.string()),   // distinguishes locations of one chain
    storeAddress: v.optional(v.string()),
    city: v.optional(v.string()),
    state: v.optional(v.string()),
    zipCode: v.optional(v.string()),
    chainKey: v.optional(v.string()),      // normalized chain, for rollups

    // ── When ───────────────────────────────────────────────────────────
    receiptDate: v.optional(v.number()),   // ms epoch, from the receipt
    receiptTime: v.optional(v.string()),   // "14:32" as printed
    scannedAt: v.number(),                 // when WE captured it

    // ── Receipt identity ───────────────────────────────────────────────
    printedReceiptNumber: v.optional(v.string()),  // human-quotable number
    transactionId: v.optional(v.string()),         // POS internal id
    receiptBarcode: v.optional(v.string()),
    laneNumber: v.optional(v.string()),
    storePhone: v.optional(v.string()),
    // Personal details, no longer written. Kept so older rows stay valid.
    cashierName: v.optional(v.string()),
    loyaltyId: v.optional(v.string()),

    // ── What was bought, matched to a product or not ───────────────────
    lines: v.optional(v.array(receiptLineFields)),

    // ── Money (integer cents throughout, consistent with priceObservations) ──
    subtotalCents: v.optional(v.number()),
    taxCents: v.optional(v.number()),
    totalCents: v.optional(v.number()),
    totalSavingsCents: v.optional(v.number()),
    paymentMethod: v.optional(v.string()),

    // ── Counts & integrity ─────────────────────────────────────────────
    itemCountPrinted: v.optional(v.number()),  // the receipt's own tally
    itemCountParsed: v.number(),               // what we extracted
    itemCountSaved: v.number(),                // what the user confirmed
    /** True when printed != parsed — a line was likely missed. */
    countMismatch: v.optional(v.boolean()),

    // ── Provenance ─────────────────────────────────────────────────────
    /** "live" = scanned & reviewed in-app; "archive" = bulk historical import
     *  whose product matches are UNVERIFIED. */
    captureMode: v.optional(v.string()),
    ocrEngine: v.optional(v.string()),
    llmModel: v.optional(v.string()),
    overallConfidence: v.optional(v.string()),
    parseWarnings: v.optional(v.array(v.string())),
    imageUrl: v.optional(v.string()),
  })
    .index("by_owner", ["ownerKey"])
    .index("by_store", ["storeId"])
    .index("by_batchId", ["batchId"])
    .index("by_scannedAt", ["scannedAt"])
    .index("by_receiptDate", ["receiptDate"])
    .index("by_chain_state", ["chainKey", "state"])
    .index("by_state_city", ["state", "city"]),

  /**
   * What went wrong for a shopper, and what they had to correct, so it can be
   * fixed without a screenshot. Nothing about who they are. See problems.ts.
   */
  problems: defineTable({
    kind: v.string(),
    where: v.string(),
    detail: v.optional(v.string()),
    /** How often the same thing happened that day. */
    count: v.number(),
    day: v.string(),
    version: v.optional(v.string()),
    firstAt: v.number(),
    lastAt: v.number(),
  })
    .index("by_day_kind", ["day", "kind", "where"])
    .index("by_lastAt", ["lastAt"]),

  /** How much has been used in a stretch of time. See limits.ts. */
  usage: defineTable({
    key: v.string(),
    count: v.number(),
    resetsAt: v.number(),
  })
    .index("by_key", ["key"])
    .index("by_resetsAt", ["resetsAt"]),

  // ════════════════════════════════════════════════════════════════════════
  // LEARNING LAYER — the system gets smarter with use, no model training
  // ════════════════════════════════════════════════════════════════════════

  /**
   * Receipt shorthand → product memory.
   *
   * THE core learning table for receipts. Receipts are extremely repetitive
   * per chain: "GRN BELL PEPR" at a given chain is the same product every
   * time. The first time we see a shorthand we pay for an LLM + OFF search;
   * every time after, this table answers instantly and for free — and it
   * gets MORE accurate as users confirm matches.
   *
   * Scope: a memory is keyed by (chainKey, normalized). chainKey is the store
   * chain id when known, or "__global__" for cross-chain knowledge. Chain
   * scoped entries always win over global ones.
   */
  shorthandMemory: defineTable({
    // Lookup key
    chainKey: v.string(),        // toChainKey() of the store, or "__global__"
    normalized: v.string(),      // `key` from normalizeShorthand() — the join key

    // What it resolves to
    upc: v.string(),             // normalized 13-digit UPC
    productId: v.optional(v.id("products")),
    displayName: v.optional(v.string()),   // human name at time of confirm

    // Examples of the raw text that mapped here (bounded, for debugging/training)
    rawExamples: v.array(v.string()),

    // Learning signal
    confirmCount: v.number(),    // times a user accepted this mapping
    rejectCount: v.number(),     // times a user replaced it with something else
    source: v.string(),          // user_confirmed | llm_match | barcode_receipt | seed

    firstSeenAt: v.number(),
    lastSeenAt: v.number(),
    lastConfirmedAt: v.optional(v.number()),
  })
    .index("by_chain_normalized", ["chainKey", "normalized"])
    .index("by_normalized", ["normalized"])
    .index("by_upc", ["upc"])
    .index("by_lastSeenAt", ["lastSeenAt"]),

  /**
   * Per-line receipt training examples.
   *
   * One row per receipt line item, capturing the raw shorthand, what the
   * model guessed, and what the user confirmed. This is the supervised
   * dataset for training our own shorthand→product matcher (and for
   * evaluating the normalizer's abbreviation dictionary).
   */
  receiptLineTraining: defineTable({
    receiptScanId: v.optional(v.id("trainingScans")),  // parent receipt image
    chainKey: v.string(),

    rawText: v.string(),         // exactly as printed on the receipt
    normalized: v.string(),      // normalizeShorthand(rawText)

    // Model prediction
    predictedName: v.optional(v.string()),
    predictedUpc: v.optional(v.string()),
    predictedConfidence: v.optional(v.number()),
    matchMethod: v.optional(v.string()),

    // Ground truth (present once the user confirms/corrects)
    confirmedUpc: v.optional(v.string()),
    confirmedName: v.optional(v.string()),
    userCorrected: v.boolean(),

    // Line economics — useful features for the matcher
    quantity: v.optional(v.number()),
    unitPrice: v.optional(v.number()),
    totalPrice: v.optional(v.number()),

    timestamp: v.number(),
    usedForTraining: v.boolean(),
  })
    .index("by_chain_normalized", ["chainKey", "normalized"])
    .index("by_usedForTraining", ["usedForTraining"])
    .index("by_userCorrected", ["userCorrected"])
    .index("by_timestamp", ["timestamp"]),
});

export default schema;
