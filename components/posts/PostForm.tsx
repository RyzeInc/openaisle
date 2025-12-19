"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useRouter } from "next/navigation";

export default function PostForm({
  onPosted,
  autoRedirect = true,
}: {
  onPosted?: () => void;
  autoRedirect?: boolean;
} = {}) {
  const [content, setContent] = useState("");
  const createPost = useMutation(api.posts.createPost);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;

    try {
      await createPost({ content: trimmed });
      setContent("");

      onPosted?.();

      // In tab mode we don't want to navigate away.
      if (autoRedirect) {
        router.push("/posts");
      }
      router.refresh();
    } catch (err) {
      console.error(err);
      alert((err as Error).message);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mb-4 space-y-2">
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Share what's happening…"
        className="w-full p-2 border rounded-md focus:outline-none focus:ring focus:border-blue-400 min-h-[80px]"
      />
      <div className="flex justify-end">
        <button
          type="submit"
          className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-md disabled:opacity-50"
          disabled={!content.trim()}
        >
          Post
        </button>
      </div>
    </form>
  );
}
