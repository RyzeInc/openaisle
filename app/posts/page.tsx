// app/posts/page.tsx
// The feed page for anonymous posts and likes.

"use client";

import { useQuery } from "convex/react";
import { Authenticated, Unauthenticated } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import PostForm from "@/components/posts/PostForm";
import PostItem from "@/components/posts/PostItem";

// This matches what getPosts returns in convex/posts.ts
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
  // Explicitly tell TS what type we expect here
  const posts = (useQuery(api.posts.getPosts) ?? []) as PostResult[];

  return (
    <main className="max-w-2xl mx-auto py-6 px-4">
      <h1 className="text-2xl font-bold mb-6">Local Feed</h1>

      <Authenticated>
        <PostForm />
        <div>
          {posts.map((post: PostResult) => (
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
