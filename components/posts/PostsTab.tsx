"use client";

import { useMemo, useState } from "react";
import { useQuery } from "convex/react";
import { Authenticated, Unauthenticated } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import PostItem from "@/components/posts/PostItem";
import PostForm from "@/components/posts/PostForm";

type PostResult = {
  _id: Id<"posts">;
  authorId: string;
  content: string;
  mediaUrl?: string;
  createdAt: number;
  pseudonym: string;
  likesCount: number;
  likedByCurrent: boolean;
  tags: string[];
  commentCount: number;
};

export default function PostsTab() {
  const posts = (useQuery(api.posts.getPosts) ?? []) as PostResult[];
  const [composerOpen, setComposerOpen] = useState(false);

  return (
    <main className="min-h-dvh bg-zinc-50 text-zinc-950">
      <div className="relative max-w-2xl mx-auto py-6 px-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex flex-col">
            <h1 className="text-xl font-semibold">Your Feed</h1>
            <button
              type="button"
              className="mt-1 text-xs text-blue-600 hover:underline text-left"
            >
              Feed Settings
            </button>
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
          <div>
            {posts.map((post) => (
              <PostItem key={post._id.toString()} post={post} />
            ))}
          </div>
        </Authenticated>

        <Unauthenticated>
          <div className="mt-4 text-sm text-gray-600">
            You must sign in to access the local feed.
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
                className="text-sm text-blue-600 hover:underline"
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
