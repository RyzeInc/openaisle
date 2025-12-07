"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { Authenticated, Unauthenticated } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import PostForm from "@/components/posts/PostForm";
import PostItem from "@/components/posts/PostItem";

type PostResult = {
  _id: Id<"posts">;
  authorId: string;
  content: string;
  mediaUrl?: string;
  createdAt: number;
  pseudonym: string;
  likesCount: number;
  likedByCurrent: boolean;
};

export default function PostsPage() {
  const posts = (useQuery(api.posts.getPosts) ?? []) as PostResult[];
  const [showComposer, setShowComposer] = useState(false);

  function toggleComposer() {
    setShowComposer((prev) => !prev);
  }

  return (
    <main className="max-w-2xl mx-auto py-6 px-4">
      {/* Header row */}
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

        {/* OpenAisle-style + button for new post */}
        <button
          type="button"
          onClick={toggleComposer}
          className="w-10 h-10 rounded-full bg-[#6c47ff] text-white flex items-center justify-center shadow-md active:scale-95 transition-transform"
          aria-label="New post"
        >
          <span className="text-2xl leading-none">+</span>
        </button>
      </div>

      <Authenticated>
        {/* Slide-down composer panel */}
        {showComposer && (
          <div className="mb-6 border rounded-2xl bg-white shadow-sm p-4">
            <h2 className="text-sm font-semibold mb-2 text-gray-800">
              Create a post
            </h2>
            <PostForm />
          </div>
        )}

        {/* Feed list */}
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
    </main>
  );
}
