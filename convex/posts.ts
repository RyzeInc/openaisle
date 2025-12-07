// convex/posts.ts
//
// Backend functions (queries and mutations) for anonymous posts and likes.
// These functions integrate with Clerk authentication via Convex’s auth context
// and automatically generate pseudonyms for users.

import { mutation, query } from "./_generated/server";
import { v } from "convex/values";

/**
 * createPost
 *
 * Creates a new post for the currently authenticated user. If the user does
 * not yet have a pseudonym in the `userProfiles` table, a pseudonym is
 * generated and stored. Posts are timestamped using `Date.now()`.
 */
export const createPost = mutation({
  args: { content: v.string(), mediaUrl: v.optional(v.string()) },
  handler: async (ctx, { content, mediaUrl }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }

    const userId = identity.subject;

    // Attempt to find an existing pseudonym for this user.
    const existingProfile = await ctx.db
      .query("userProfiles")
      .filter((q) => q.eq(q.field("userId"), userId))
      .first();

    let pseudonym = existingProfile?.pseudonym;

    // If none exists, generate and persist a new pseudonym.
    if (!existingProfile) {
      pseudonym =
        "User" + Math.floor(100000 + Math.random() * 900000).toString();
      await ctx.db.insert("userProfiles", { userId, pseudonym });
    }

    // Insert the post into the `posts` table.
    const postId = await ctx.db.insert("posts", {
      authorId: userId,
      content,
      mediaUrl,
      createdAt: Date.now(),
      location: undefined,
    });

    return postId;
  },
});

/**
 * getPosts
 *
 * Returns a list of posts ordered by creation time (newest first). Each post
 * includes the author’s pseudonym, the number of likes, and whether the
 * current user has liked it.
 */
export const getPosts = query({
  args: {},
  handler: async (ctx) => {
    const postDocs = await ctx.db.query("posts").collect();
    const identity = await ctx.auth.getUserIdentity();
    const currentUserId = identity?.subject ?? null;

    const likesDocs = await ctx.db.query("likes").collect();
    const likesByPost: Record<string, string[]> = {};

    for (const like of likesDocs) {
      const postId = like.postId.toString();
      if (!likesByPost[postId]) likesByPost[postId] = [];
      likesByPost[postId].push(like.userId);
    }

    const result: Array<{
      _id: any;
      authorId: string;
      content: string;
      mediaUrl?: string;
      createdAt: number;
      pseudonym: string;
      likesCount: number;
      likedByCurrent: boolean;
    }> = [];

    for (const post of postDocs) {
      const profile = await ctx.db
        .query("userProfiles")
        .filter((q) => q.eq(q.field("userId"), post.authorId))
        .first();

      const pseudonym = profile?.pseudonym ?? "Anonymous";
      const likesForPost = likesByPost[post._id.toString()] ?? [];
      const likesCount = likesForPost.length;
      const likedByCurrent = currentUserId
        ? likesForPost.includes(currentUserId)
        : false;

      result.push({
        _id: post._id,
        authorId: post.authorId,
        content: post.content,
        mediaUrl: post.mediaUrl,
        createdAt: post.createdAt,
        pseudonym,
        likesCount,
        likedByCurrent,
      });
    }

    result.sort((a, b) => b.createdAt - a.createdAt);
    return result;
  },
});

/**
 * likePost
 *
 * Toggles the current user’s like on a given post. If the like already
 * exists, it is removed; otherwise, a new like document is inserted.
 */
export const likePost = mutation({
  args: { postId: v.id("posts") },
  handler: async (ctx, { postId }) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Not authenticated");
    }

    const userId = identity.subject;

    const existingLike = await ctx.db
      .query("likes")
      .filter((q) =>
        q.and(
          q.eq(q.field("postId"), postId),
          q.eq(q.field("userId"), userId)
        )
      )
      .first();

    if (existingLike) {
      await ctx.db.delete(existingLike._id);
      return { liked: false };
    }

    await ctx.db.insert("likes", { postId, userId });
    return { liked: true };
  },
});
