// app/posts/new/page.tsx
// Dedicated page for creating a new post.

"use client";

import PostForm from "@/components/posts/PostForm";
import { useRouter } from "next/navigation";

export default function NewPostPage() {
  const router = useRouter();

  function goBack() {
    router.back();
  }

  return (
    <main className="max-w-2xl mx-auto py-6 px-4">
      <div className="flex items-center justify-between mb-4">
        <button
          type="button"
          onClick={goBack}
          className="text-sm text-blue-600 hover:underline"
        >
          ← Back
        </button>
        <h1 className="text-lg font-semibold">New Post</h1>
        <div className="w-12" /> {/* spacer */}
      </div>

      <section className="border rounded-2xl bg-white shadow-sm p-4">
        <PostForm />
      </section>
    </main>
  );
}
