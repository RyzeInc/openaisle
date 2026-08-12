"use client";

import { useState } from "react";
import { useQuery, Authenticated, Unauthenticated } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import PostItem from "@/components/posts/PostItem";
import PostForm from "@/components/posts/PostForm";
import { EmptyFeedIllustration } from "@/components/ui/illustrations";
import { SkeletonCard } from "@/components/ui/skeleton";

type PostResult = {
  _id: Id<"posts">;
  authorId: string;
  content: string;
  mediaUrl?: string;
  createdAt: number;
  pseudonym: string;
  currentScreenName: string; // Live-looked-up screen name
  likesCount: number;
  likedByCurrent: boolean;
  tags: string[];
  commentCount: number;
};

function AuthedFeed() {
  /**
   * Keep `undefined` (still loading) distinct from `[]` (genuinely empty).
   * Coercing the two together made a slow connection read as "No posts yet".
   */
  const posts = useQuery(api.posts.getPosts, {}) as PostResult[] | undefined;
  const isLoading = posts === undefined;

  if (isLoading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading posts">
        {Array.from({ length: 3 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  return (
    <div>
      {posts.length === 0 ? (
        <div className="text-center py-12">
          <div className="flex justify-center mb-4">
            <EmptyFeedIllustration />
          </div>
          <h3 className="font-medium text-zinc-900 mb-1">No posts yet</h3>
          <p className="text-sm text-zinc-500">
            Be the first to share something with the community
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => (
            <PostItem key={post._id} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function PostsTab() {
  const [composerOpen, setComposerOpen] = useState(false);

  return (
    <main className="min-h-dvh bg-[#F4EFE6] text-zinc-950">
      <div className="relative max-w-2xl mx-auto py-6 px-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex flex-col">
            <h1 className="text-xl font-semibold">Your Feed</h1>
            <p className="mt-1 text-xs text-zinc-500">
              What shoppers are sharing right now
            </p>
          </div>
        </div>

        {/* Floating + button */}
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="fixed top-20 right-4 z-20 w-12 h-12 rounded-full bg-[#6c47ff] text-white flex items-center justify-center shadow-md active:scale-95 transition-transform"
          aria-label="New post"
        >
          <span className="text-3xl leading-none">+</span>
        </button>

        <Authenticated>
          <AuthedFeed />
        </Authenticated>

        <Unauthenticated>
          <div className="mt-6 text-sm text-gray-600">
            You’re signed out. Sign in from the Profile tab to use Posts.
          </div>
        </Unauthenticated>
      </div>

      {/* Composer modal */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center">
          <div className="w-full sm:max-w-xl bg-white rounded-t-3xl sm:rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                className="text-sm text-[#6c47ff] hover:underline"
                onClick={() => setComposerOpen(false)}
              >
                Close
              </button>
              <h2 className="text-lg font-semibold">New Post</h2>
              <div className="w-12" />
            </div>

            <PostForm
              autoRedirect={false}
              onPosted={() => setComposerOpen(false)}
            />
          </div>
        </div>
      )}
    </main>
  );
}
