// convex/schema.ts
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const schema = defineSchema({
  // Messages table (existing)
  messages: defineTable({
    body: v.string(),
    userId: v.string(),
    createdAt: v.number(), // timestamp
  }),

  // Posts table: stores text posts with optional media attachments.
  posts: defineTable({
    authorId: v.string(),
    content: v.string(),
    mediaUrl: v.optional(v.string()),
    createdAt: v.number(),
    location: v.optional(v.string()),
    // Pseudonym stored for flexibility, even if UI shows "Shopper"
    pseudonym: v.string(),
    // Tags applied automatically based on content (e.g. "Weather", "Sale")
    tags: v.array(v.string()),
  }).index("by_createdAt", ["createdAt"]),

  // Comments on posts
  comments: defineTable({
    postId: v.id("posts"),
    authorId: v.string(),
    content: v.string(),
    createdAt: v.number(),
    pseudonym: v.string(),
  }).index("by_post_createdAt", ["postId", "createdAt"]),

  // Likes on posts
  likes: defineTable({
    postId: v.id("posts"),
    userId: v.string(),
    // Make optional so existing docs without createdAt still validate
    createdAt: v.optional(v.number()),
  }).index("by_post_user", ["postId", "userId"]),

  // UserProfiles table: stores pseudonyms and optional address information.
  userProfiles: defineTable({
    userId: v.string(),
    pseudonym: v.string(),
    address: v.optional(v.string()),
  }),

  // Items table for your crowdsourced product data.
  items: defineTable({
    // Core searchable fields
    name: v.string(),        // e.g. "Lays BBQ Potato Chips"
    category: v.string(),    // e.g. "Snacks", "Produce"
    brand: v.string(),       // e.g. "Lays", "Generic"
    size: v.string(),        // e.g. "12 oz bag", "1 lb bunch"

    // Numeric helpers for filtering/sorting
    sizeNumeric: v.optional(v.number()),   // e.g. 12 for 12 oz, 16 for 16 oz
    price: v.number(),                     // price tag value
    pricePerUnit: v.optional(v.number()),  // price per lb / per oz / per count

    // Metadata
    createdAt: v.number(),   // Date.now()
  }),
});

export default schema;
