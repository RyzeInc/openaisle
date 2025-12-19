import { query, mutation } from "./_generated/server";
import { v } from "convex/values";

function extractTags(content: string): string[] {
  const text = content.toLowerCase();
  const tags = new Set<string>();

  if (text.includes("crime") || text.includes("suspicious") || text.includes("checking doors")) {
    tags.add("Safety and Security");
  }
  if (text.includes("attempted") || text.includes("break-in")) {
    tags.add("Attempted Crime");
  }

  if (text.includes("tornado") || text.includes("storm") || text.includes("hurricane")) {
    tags.add("Weather");
    if (text.includes("tornado")) tags.add("Tornado Warning");
  }

  if (text.includes("lost dog") || text.includes("lost cat") || text.includes("missing pet")) {
    tags.add("Lost and Found Pets");
    if (text.includes("dog")) tags.add("Lost Dog");
    if (text.includes("cat")) tags.add("Lost Cat");
  }
  if (text.includes("found") && tags.has("Lost and Found Pets")) {
    tags.add("Resolved");
  }

  if (text.includes("bogo") || text.includes("sale") || text.includes("discount")) {
    tags.add("Sale");
  }
  if (text.includes("store brand") || text.includes("generic")) {
    tags.add("Store Brand");
  }
  if (text.includes("neighborhood") || text.includes("near me") || text.includes("local")) {
    tags.add("Neighborhood");
  }

  return Array.from(tags);
}

export const createPost = mutation({
  args: { content: v.string(), mediaUrl: v.optional(v.string()) },
  handler: async (ctx, { content, mediaUrl }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const userId = identity.subject;
    const tags = extractTags(content);
    const pseudonym = "Shopper";

    return await ctx.db.insert("posts", {
      authorId: userId,
      content,
      mediaUrl,
      createdAt: Date.now(),
      location: undefined,
      pseudonym,
      tags,
    });
  },
});

export const getPosts = query({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    const currentUserId = identity?.subject ?? null;

    const posts = await ctx.db
      .query("posts")
      .withIndex("by_createdAt")
      .order("desc")
      .take(50);

    const results: any[] = [];

    for (const post of posts) {
      const likes = await ctx.db
        .query("likes")
        .withIndex("by_post_user", (q) => q.eq("postId", post._id))
        .collect();

      const likesCount = likes.length;
      const likedByCurrent = !!currentUserId && likes.some((l) => l.userId === currentUserId);

      const comments = await ctx.db
        .query("comments")
        .withIndex("by_post_createdAt", (q) => q.eq("postId", post._id))
        .collect();

      const commentCount = comments.length;

      results.push({ ...post, likesCount, likedByCurrent, commentCount });
    }

    return results;
  },
});

export const likePost = mutation({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const userId = identity.subject;

    const existing = await ctx.db
      .query("likes")
      .withIndex("by_post_user", (q) => q.eq("postId", postId).eq("userId", userId))
      .unique();

    if (existing) {
      await ctx.db.delete(existing._id);
      return { liked: false };
    }

    await ctx.db.insert("likes", { postId, userId, createdAt: Date.now() });
    return { liked: true };
  },
});

export const createComment = mutation({
  args: { postId: v.id("posts"), content: v.string() },
  handler: async (ctx, { postId, content }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Not authenticated");

    const userId = identity.subject;
    const pseudonym = "Shopper";

    return await ctx.db.insert("comments", {
      postId,
      authorId: userId,
      content,
      createdAt: Date.now(),
      pseudonym,
    });
  },
});

export const getComments = query({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    return await ctx.db
      .query("comments")
      .withIndex("by_post_createdAt", (q) => q.eq("postId", postId))
      .order("asc")
      .take(100);
  },
});
