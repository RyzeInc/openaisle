// components/posts/PostItem.tsx
// OpenAisle feed card UI: "Shopper", relative time, media, tags, likes.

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
    pseudonym: string; // kept in type but not used for display
    likesCount: number;
    likedByCurrent: boolean;
  };
}

// Small helper: turn a timestamp into "3 hrs ago", "2 days ago", etc.
function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diffMs = now - timestamp;
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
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

  // Privacy-friendly display name
  const displayName = "Shopper";
  const relativeTime = formatRelativeTime(post.createdAt);

  // Maybe used later for "New" badge, but safe to keep simple for now.

  return (
    <article className="border rounded-2xl mb-6 bg-white shadow-sm overflow-hidden">
      {/* Top row: Shopper + menu */}
      <header className="flex items-center justify-between px-4 pt-3 pb-2">
        <div className="flex flex-col">
          <span className="text-sm font-semibold text-gray-900">
            {displayName}
          </span>
          <span className="text-xs text-gray-500">{relativeTime}</span>
        </div>
        <button
          type="button"
          className="text-gray-400 hover:text-gray-600 px-2 py-1"
          aria-label="Post options"
        >
          •••
        </button>
      </header>

      {/* Media, if present */}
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
        {/* Content text */}
        <p className="mb-3 text-[15px] leading-relaxed text-gray-900 whitespace-pre-wrap break-words">
          {post.content}
        </p>

        {/* OpenAisle-style tags row.
            Right now they are static placeholders, later they can be driven by data. */}
        <div className="flex flex-wrap gap-2 mb-3 text-xs font-medium">
          <span className="px-2 py-1 rounded-full bg-indigo-50 text-indigo-700">
            Store Brand
          </span>
          <span className="px-2 py-1 rounded-full bg-emerald-50 text-emerald-700">
            Neighborhood
          </span>
          <span className="px-2 py-1 rounded-full bg-amber-50 text-amber-700">
            Sale Type
          </span>
        </div>

        {/* Actions: likes + comments placeholder */}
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

          <div className="flex items-center gap-1">
            <span>💬</span>
            <span>Comments</span>
            <span>(0)</span>
          </div>
        </div>
      </div>
    </article>
  );
}
