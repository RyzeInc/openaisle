"use client";

import PostForm from "@/components/posts/PostForm";
import { useRouter } from "next/navigation";

export default function NewPostPage() {
  const router = useRouter();

  return (
    <div className="app-shell bg-zinc-50 overflow-auto">
      <main className="text-zinc-950">
        <div className="max-w-2xl mx-auto py-6 px-4">
          <div className="flex items-center justify-between mb-4">
            <button
              type="button"
              onClick={() => router.back()}
              className="text-sm text-blue-600 hover:underline"
            >
              ← Back
            </button>
            <h1 className="text-lg font-semibold">New Post</h1>
            <div className="w-12" />
          </div>

          <section className="border rounded-2xl bg-white shadow-sm p-4">
            <PostForm />
          </section>
        </div>
      </main>
    </div>
  );
}
