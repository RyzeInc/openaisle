import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

const schema = defineSchema({
  messages: defineTable({
    body: v.string(),
    userId: v.string(),
    createdAt: v.number(), // timestamp
  }),
});

export default schema;
