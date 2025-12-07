// components/posts/PostItem.tsx
// Displays a single post with pseudonym, timestamp, content, and a like button.

"use client";

import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

interface PostProps {
  post: {
    _id: Id<"posts">;
    authorId: string;
    content: string;
    mediaUrl?: string;
    createdAt: number;
    pseudonym: string;
    likesCount: number;
    likedByCurrent: boolean;
  };
}

export default function PostItem({ post }: PostProps) {
  const toggleLike = useMutation(api.posts.likePost);

  async function handleLike() {
    try {
      await toggleLike({ postId: post._id });
    } catch (err) {
      console.error(err);
      alert((err as Error).message);
    }
  }

  const dateStr = new Date(post.createdAt).toLocaleString();

  return (
    <div className="border rounded-lg p-4 mb-4 bg-white shadow-sm">
      <div className="flex justify-between items-center text-sm text-gray-500 mb-1">
        <span className="font-medium text-gray-700">{post.pseudonym}</span>
        <span>{dateStr}</span>
      </div>

      <p className="mb-3 whitespace-pre-wrap break-words">{post.content}</p>

      {post.mediaUrl && (
        <div className="mb-3">
          {post.mediaUrl.match(/\.(png|jpe?g|gif|webp)$/i) ? (
            <img
              src={post.mediaUrl}
              alt="Post media"
              className="max-h-64 w-full object-contain rounded"
            />
          ) : (
            <video
              controls
              src={post.mediaUrl}
              className="max-h-64 w-full rounded"
            />
          )}
        </div>
      )}

      <button
        onClick={handleLike}
        className="text-sm text-blue-600 hover:underline focus:outline-none"
      >
        {post.likedByCurrent ? "Unlike" : "Like"} ({post.likesCount})
      </button>
    </div>
  );
}
