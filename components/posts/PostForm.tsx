"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/toast";
import { Loader2 } from "lucide-react";

export default function PostForm({
  onPosted,
  autoRedirect = true,
}: {
  onPosted?: () => void;
  autoRedirect?: boolean;
} = {}) {
  const [content, setContent] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const createPost = useMutation(api.posts.createPost);
  const router = useRouter();
  const { addToast } = useToast();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed || isPosting) return;

    setIsPosting(true);
    try {
      await createPost({ content: trimmed });
      setContent("");

      // Say it worked — the feed updating on its own is easy to miss.
      addToast({ type: "success", title: "Posted" });

      onPosted?.();

      // In tab mode we don't want to navigate away.
      if (autoRedirect) {
        router.push("/posts");
      }
      router.refresh();
    } catch (err) {
      console.error(err);
      addToast({
        type: "error",
        title: "Couldn't post",
        message: err instanceof Error ? err.message : "Please try again.",
      });
    } finally {
      setIsPosting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="mb-4 space-y-2">
      <label htmlFor="post-content" className="sr-only">
        Post content
      </label>
      <textarea
        id="post-content"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Share what's happening…"
        disabled={isPosting}
        className="w-full p-2 border rounded-md focus:outline-none focus:ring focus:border-blue-400 min-h-[80px] disabled:opacity-60"
      />
      <div className="flex justify-end">
        <button
          type="submit"
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#6c47ff] rounded-full active:scale-95 transition-transform disabled:opacity-50 disabled:active:scale-100"
          disabled={!content.trim() || isPosting}
        >
          {isPosting && <Loader2 className="size-4 animate-spin" />}
          {isPosting ? "Posting…" : "Post"}
        </button>
      </div>
    </form>
  );
}
