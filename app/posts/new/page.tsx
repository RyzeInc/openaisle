import { redirect } from "next/navigation";

/**
 * Composing happens in the modal on the feed itself, which is the only path
 * anything in the app links to. This route stayed reachable by URL and served
 * a second, divergent composer — redirect so there is one place to write a post.
 */
export default function NewPostPage() {
  redirect("/posts");
}
