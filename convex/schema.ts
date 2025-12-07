import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const schema = defineSchema({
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
  }),

  // Likes table: many-to-many relationship between users and posts.
  likes: defineTable({
    userId: v.string(),
    postId: v.id("posts"),
  }),

  // UserProfiles table: stores pseudonyms and optional address information.
  userProfiles: defineTable({
    userId: v.string(),
    pseudonym: v.string(),
    address: v.optional(v.string()),
  }),
});

export default schema;
