"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useToast } from "@/components/ui/toast";

interface PostCommentsProps {
  postId: Id<"posts">;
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

// Comment type from Convex
interface Comment {
  _id: { toString(): string };
  pseudonym?: string;
  currentScreenName?: string; // Live-looked-up screen name
  createdAt: number;
  content: string;
}

export default function PostComments({ postId }: PostCommentsProps) {
  const [text, setText] = useState("");
  const comments = useQuery(api.posts.getComments, { postId }) as Comment[] ?? [];
  const createComment = useMutation(api.posts.createComment);
  const { addToast } = useToast();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;

    try {
      await createComment({ postId, content: text.trim() });
      setText("");
      addToast({ type: "success", title: "Comment added" });
    } catch (err) {
      console.error(err);
      addToast({
        type: "error",
        title: "Couldn't add comment",
        message: err instanceof Error ? err.message : "Please try again.",
      });
    }
  }

  return (
    <div className="mt-3 border-t pt-3">
      <div className="space-y-2 mb-3">
        {comments.map((c) => (
          <div key={c._id.toString()} className="text-sm">
            <div className="flex items-center justify-between text-gray-500 mb-0.5">
              <span className="font-semibold text-gray-800">{c.currentScreenName || c.pseudonym || "Shopper"}</span>
              <span>{formatRelativeTime(c.createdAt)}</span>
            </div>
            <p className="text-gray-800 whitespace-pre-wrap break-words">{c.content}</p>
          </div>
        ))}
        {comments.length === 0 && (
          <p className="text-xs text-gray-500">No comments yet. Be the first to respond.</p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Add a comment..."
          className="flex-1 rounded-full border px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
        />
        <button
          type="submit"
          className="px-3 py-1.5 text-xs rounded-full bg-[#6c47ff] text-white font-medium active:scale-95 transition-transform"
        >
          Post
        </button>
      </form>
    </div>
  );
}
