/**
 * Keeps the paid reader from being run up by one person, or by a stranger's
 * script. Server only. Nobody has to sign in, so people without an account are
 * told apart by their connection, scrambled so it can't be traced back.
 *
 * READER_DAILY_LIMIT on the website changes how much everyone together can read
 * in a day. At Haiku's price the default is at most a few dollars.
 */

import { createHash } from "node:crypto";
import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { NextResponse, type NextRequest } from "next/server";
import { api } from "@/convex/_generated/api";
import { reportFromServer } from "@/lib/reportFromServer";

/** For one person: how many in ten minutes, and in a day. */
const LIMITS = {
  tag: { soon: 80, day: 600 },
  receipt: { soon: 15, day: 80 },
  check: { soon: 25, day: 150 },
  package: { soon: 40, day: 250 },
  listings: { soon: 20, day: 60 },
  training: { soon: 100, day: 800 },
} as const;

export type ReaderUse = keyof typeof LIMITS;

/** What a refusal tells the app. `retryAfter` is in seconds. */
export interface ReaderRefusal {
  error: string;
  code: "limit";
  retryAfter: number;
}

const DAY = 86_400;

async function whoIs(request: NextRequest): Promise<string> {
  const { userId } = await auth().catch(() => ({ userId: null }));
  if (userId) return `user:${userId}`;
  const address = request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const day = new Date().toISOString().slice(0, 10);
  return `ip:${createHash("sha256").update(`openaisle ${day} ${address}`).digest("hex").slice(0, 20)}`;
}

/** Used only while our database can't be asked. Each server counts for itself. */
const counted = new Map<string, { count: number; resetsAt: number }>();
function takeHere(windows: Array<{ key: string; limit: number; seconds: number }>) {
  const now = Date.now();
  if (counted.size > 5000) counted.clear();
  for (const w of windows) {
    const row = counted.get(w.key);
    if (row && row.resetsAt > now && row.count >= w.limit) return { ok: false as const, key: w.key, retryAfter: Math.ceil((row.resetsAt - now) / 1000) };
  }
  for (const w of windows) {
    const row = counted.get(w.key);
    if (row && row.resetsAt > now) row.count++;
    else counted.set(w.key, { count: 1, resetsAt: now + w.seconds * 1000 });
  }
  return { ok: true as const };
}

/** The refusal to send back, or null to go ahead. */
export async function refuseIfOverused(request: NextRequest, use: ReaderUse): Promise<NextResponse | null> {
  // Another website's pages can't use ours.
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return NextResponse.json({ error: "Not allowed" }, { status: 403 });
  }

  const who = await whoIs(request);
  const { soon, day } = LIMITS[use];
  const windows: Array<{ key: string; limit: number; seconds: number }> = [
    { key: `${use}:10m:${who}`, limit: soon, seconds: 600 },
    { key: `${use}:day:${who}`, limit: day, seconds: DAY },
  ];
  const paid = use !== "listings" && use !== "training";
  if (paid) windows.push({ key: "reader:day:everyone", limit: Number(process.env.READER_DAILY_LIMIT) || 3000, seconds: DAY });

  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  const asked = url
    ? await Promise.race([
        new ConvexHttpClient(url).mutation(api.limits.take, { windows, serverKey: process.env.READER_LIMIT_KEY }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
      ]).catch((err) => {
        console.warn("[Limits] our database didn't answer:", err);
        return null;
      })
    : null;
  const result = asked ?? takeHere(windows);
  if (result.ok) return null;

  const everyone = result.key.endsWith(":everyone");
  void reportFromServer("limit-reached", use, everyone ? "everyone, for the day" : result.key.includes(":day:") ? "one person, for the day" : "one person, for ten minutes");
  const minutes = Math.max(1, Math.ceil(result.retryAfter / 60));
  const wait = minutes >= 90 ? "tomorrow" : `in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
  const refusal: ReaderRefusal = {
    error: `That's the limit for reading photos right now. Try again ${wait}, or type it in.`,
    code: "limit",
    retryAfter: result.retryAfter,
  };
  return NextResponse.json(refusal, { status: 429, headers: { "Retry-After": String(result.retryAfter) } });
}
