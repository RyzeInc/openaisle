/**
 * lib/adminAuth.ts
 *
 * Server-side admin gate for the `/api/admin/*` routes.
 *
 * The admin dashboard reads its data through these routes rather than calling
 * Convex from the browser, so this is the enforcement point for the dashboard:
 * without it, every admin endpoint is world-readable. The Convex functions
 * behind them are gated too (see convex/lib/auth.ts `requireAdmin`) — this
 * layer stops an unauthorised request before it costs a database round-trip,
 * and forwards the caller's identity so the Convex gate can agree.
 *
 * Grant admin by either:
 *   - ADMIN_CLERK_USER_IDS="user_abc,user_def"   (also set on the Convex deployment)
 *   - Clerk publicMetadata `{ "role": "admin" }` on the user
 */

import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { ADMIN_DISABLED } from "./adminSwitch";

/**
 * ⚠️ TEMPORARY — ADMIN GATE DISABLED
 *
 * While this is `false`, every `/api/admin/*` route serves any caller,
 * signed in or not. The check below is intact and unused; flip to `true`
 * to restore it.
 *
 * Re-enable alongside the matching constants in convex/lib/auth.ts and
 * proxy.ts — see the note in convex/lib/auth.ts for the full checklist.
 */
const ADMIN_GATE_ENABLED = false;

const CONVEX_URL =
  process.env.ADMIN_CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL!;

function envAdminClerkIds(): string[] {
  return (process.env.ADMIN_CLERK_USER_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
}

type AdminOk = { ok: true; userId: string; convex: ConvexHttpClient };
type AdminDenied = { ok: false; response: NextResponse };

/**
 * Resolve the caller as an admin, or produce the response to return instead.
 *
 * Signed-out callers get 401; signed-in non-admins get 404 rather than 403, so
 * the existence of the admin surface isn't confirmed to someone probing for it.
 */
export async function requireAdminRequest(): Promise<AdminOk | AdminDenied> {
  if (ADMIN_DISABLED) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Not found" }, { status: 404 }),
    };
  }

  const { userId, getToken, sessionClaims } = await auth();

  // Gate disabled: hand back a working client and skip the checks entirely.
  // The token is still forwarded when there is one, so re-enabling only the
  // Convex layer keeps working.
  if (!ADMIN_GATE_ENABLED) {
    const convex = new ConvexHttpClient(CONVEX_URL);
    const token = userId ? await getToken({ template: "convex" }) : null;
    if (token) convex.setAuth(token);
    return { ok: true, userId: userId ?? "gate-disabled", convex };
  }

  if (!userId) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  const metadataRole = (
    sessionClaims?.publicMetadata as { role?: string } | undefined
  )?.role;

  const isAdmin =
    metadataRole === "admin" || envAdminClerkIds().includes(userId);

  if (!isAdmin) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Not found" }, { status: 404 }),
    };
  }

  // Forward the caller's identity so Convex's own requireAdmin sees a real
  // signed-in admin rather than an anonymous service call.
  const convex = new ConvexHttpClient(CONVEX_URL);
  const token = await getToken({ template: "convex" });
  if (token) convex.setAuth(token);

  return { ok: true, userId, convex };
}
