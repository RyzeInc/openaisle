// app/posts/page.tsx

"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { Authenticated, Unauthenticated } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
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
  tags: string[];
  commentCount: number;
};

export default function PostsPage() {
  const router = useRouter();
  const posts = (useQuery(api.posts.getPosts) ?? []) as PostResult[];

  function goToNewPost() {
    router.push("/posts/new");
  }

  return (
    <main className="relative max-w-2xl mx-auto py-6 px-4">
      {/* Header */}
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

      {/* Floating + button (always visible) */}
      <button
        type="button"
        onClick={goToNewPost}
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
    </main>
  );
}
