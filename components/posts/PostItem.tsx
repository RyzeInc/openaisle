// components/posts/PostItem.tsx
// OpenAisle feed card: Shopper name, relative time, tags, likes, comments.

"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import PostComments from "@/components/posts/PostComments";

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
    tags: string[];
    commentCount: number;
  };
}

function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diffMs = now - timestamp;
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffMin < 1) return "Just now";
  if (diffMin === 1) return "1 min ago";
  if (diffMin < 60) return `${diffMin} mins ago`;
  if (diffHr === 1) return "1 hr ago";
  if (diffHr < 24) return `${diffHr} hrs ago`;
  if (diffDay === 1) return "1 day ago";
  return `${diffDay} days ago`;
}

function tagColor(tag: string): string {
  const t = tag.toLowerCase();
  if (t.includes("weather") || t.includes("tornado"))
    return "bg-blue-50 text-blue-700";
  if (t.includes("safety") || t.includes("security"))
    return "bg-red-50 text-red-700";
  if (t.includes("resolved"))
    return "bg-emerald-50 text-emerald-700";
  if (t.includes("sale"))
    return "bg-amber-50 text-amber-700";
  if (t.includes("store brand"))
    return "bg-indigo-50 text-indigo-700";
  if (t.includes("lost"))
    return "bg-pink-50 text-pink-700";
  return "bg-gray-100 text-gray-700";
}

export default function PostItem({ post }: PostProps) {
  const toggleLike = useMutation(api.posts.likePost);
  const [showComments, setShowComments] = useState(false);

  async function handleLike() {
    try {
      await toggleLike({ postId: post._id });
    } catch (err) {
      console.error(err);
      alert((err as Error).message);
    }
  }

  const displayName = "Shopper";
  const relativeTime = formatRelativeTime(post.createdAt);

  return (
    <article className="border rounded-2xl mb-6 bg-white shadow-sm overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between px-4 pt-3 pb-2">
        <div className="flex flex-col">
          <span className="text-sm font-semibold text-gray-900">
            {displayName}
          </span>
          <span className="text-xs text-gray-500">
            {relativeTime}
          </span>
        </div>
        <button
          type="button"
          className="text-gray-400 hover:text-gray-600 px-2 py-1"
          aria-label="Post options"
        >
          •••
        </button>
      </header>

      {/* Media */}
      {post.mediaUrl && (
        <div className="w-full max-h-72 overflow-hidden bg-black">
          {post.mediaUrl.match(/\.(png|jpe?g|gif|webp)$/i) ? (
            <img
              src={post.mediaUrl}
              alt="Post media"
              className="w-full h-72 object-cover"
            />
          ) : (
            <video
              controls
              src={post.mediaUrl}
              className="w-full h-72 object-cover"
            />
          )}
        </div>
      )}

      {/* Body */}
      <div className="px-4 pt-3 pb-4">
        <p className="mb-3 text-[15px] leading-relaxed text-gray-900 whitespace-pre-wrap break-words">
          {post.content}
        </p>

        {/* Tags */}
        {post.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3 text-xs font-medium">
            {post.tags.map((tag) => (
              <span
                key={tag}
                className={`px-2 py-1 rounded-full ${tagColor(tag)}`}
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-6 text-sm text-gray-600">
          <button
            type="button"
            onClick={handleLike}
            className="flex items-center gap-1 hover:text-[#6c47ff] focus:outline-none"
          >
            <span>👍</span>
            <span>{post.likedByCurrent ? "Liked" : "Like"}</span>
            <span>({post.likesCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setShowComments((prev) => !prev)}
            className="flex items-center gap-1 hover:text-[#6c47ff] focus:outline-none"
          >
            <span>💬</span>
            <span>Comments</span>
            <span>({post.commentCount})</span>
          </button>
        </div>

        {/* Comments section */}
        {showComments && <PostComments postId={post._id} />}
      </div>
    </article>
  );
}
