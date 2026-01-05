import { query, mutation, type MutationCtx, type QueryCtx } from "./_generated/server";
import { v } from "convex/values";
import { makeScreenName } from "./usernames";
import type { Doc } from "./_generated/dataModel";

type PostWithMeta = Doc<"posts"> & {
  likesCount: number;
  likedByCurrent: boolean;
  commentCount: number;
  currentScreenName: string; // Live-looked-up screen name
};

type CommentWithMeta = Doc<"comments"> & {
  currentScreenName: string; // Live-looked-up screen name
};

// Helper to get current screen name for a Clerk user ID
async function getCurrentScreenName(ctx: QueryCtx, clerkUserId: string, fallback: string): Promise<string> {
  // Find user by Clerk ID
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", clerkUserId))
    .first();
  
  if (!user) return fallback;
  
  // Find their current profile
  const profile = await ctx.db
    .query("profiles")
    .withIndex("by_userId", (q) => q.eq("userId", user._id))
    .first();
  
  return profile?.screenName ?? fallback;
}

async function getOrCreatePseudonym(ctx: MutationCtx, clerkUserId: string): Promise<string> {
  const user = await ctx.db
    .query("users")
    .withIndex("by_clerkUserId", (q) => q.eq("clerkUserId", clerkUserId))
    .first();

  if (user) {
    const profile = await ctx.db
      .query("profiles")
      .withIndex("by_userId", (q) => q.eq("userId", user._id))
      .first();
    if (profile) return profile.screenName;
  }

  // Fallback: deterministic name; best-effort record creation
  let variant = 0;
  let pseudonym = makeScreenName(clerkUserId, variant);
  while (
    (await ctx.db
      .query("profiles")
      .withIndex("by_screenName", (q) => q.eq("screenName", pseudonym))
      .first())
  ) {
    variant += 1;
    pseudonym = makeScreenName(clerkUserId, variant);
    if (variant > 50) break;
  }

  try {
    const userId =
      user?._id ??
      (await ctx.db.insert("users", {
        clerkUserId,
        phoneHash: undefined,
        createdAt: Date.now(),
        status: "active",
      }));

    await ctx.db.insert("profiles", {
      userId,
      screenName: pseudonym,
      avatarId: "default",
      bio: "",
      screenNameChangedAt: undefined,
      screenNameChangeCount: 0,
    });
  } catch {
    // ignore
  }

  return pseudonym;
}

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
    const pseudonym = await getOrCreatePseudonym(ctx, userId);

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

    const posts = await ctx.db.query("posts").withIndex("by_createdAt").order("desc").take(50);

    const results: PostWithMeta[] = [];
    for (const post of posts) {
      const likes = await ctx.db
        .query("likes")
        .withIndex("by_post_user", (q) => q.eq("postId", post._id))
        .collect();

      const likedByCurrent = !!currentUserId && likes.some((l) => l.userId === currentUserId);

      const comments = await ctx.db
        .query("comments")
        .withIndex("by_post_createdAt", (q) => q.eq("postId", post._id))
        .collect();

      // Live-lookup current screen name (Priority 4: names update when profile changes)
      const currentScreenName = await getCurrentScreenName(ctx, post.authorId, post.pseudonym);

      results.push({
        ...post,
        likesCount: likes.length,
        likedByCurrent,
        commentCount: comments.length,
        currentScreenName,
      });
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
    const pseudonym = await getOrCreatePseudonym(ctx, userId);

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
    const comments = await ctx.db
      .query("comments")
      .withIndex("by_post_createdAt", (q) => q.eq("postId", postId))
      .order("asc")
      .take(100);

    // Live-lookup current screen names for all comment authors (Priority 4)
    const results: CommentWithMeta[] = [];
    for (const comment of comments) {
      const currentScreenName = await getCurrentScreenName(ctx, comment.authorId, comment.pseudonym);
      results.push({
        ...comment,
        currentScreenName,
      });
    }

    return results;
  },
});
