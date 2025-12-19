import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const schema = defineSchema({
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

  comments: defineTable({
    postId: v.id("posts"),
    authorId: v.string(),
    content: v.string(),
    createdAt: v.number(),
    pseudonym: v.string(),
  }).index("by_post_createdAt", ["postId", "createdAt"]),

  likes: defineTable({
    postId: v.id("posts"),
    userId: v.string(),
    createdAt: v.optional(v.number()),
  }).index("by_post_user", ["postId", "userId"]),

  userProfiles: defineTable({
    userId: v.string(),
    pseudonym: v.string(),
    address: v.optional(v.string()),
  }),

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
});

export default schema;
