import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import type { ProblemKind } from "./problemKinds";

/** Notes a problem from one of our own routes. Never throws, and never waits long. */
export async function reportFromServer(kind: ProblemKind, where: string, detail?: string): Promise<void> {
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!url) return;
  try {
    await Promise.race([
      new ConvexHttpClient(url).mutation(api.problems.report, {
        kind,
        where,
        detail,
        version: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7),
      }),
      new Promise((resolve) => setTimeout(resolve, 2000)),
    ]);
  } catch (err) {
    console.warn("[Problems] couldn't note", kind, where, err);
  }
}
