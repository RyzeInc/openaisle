import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { ADMIN_DISABLED } from "./lib/adminSwitch";

/**
 * ⚠️ TEMPORARY — ADMIN GATE DISABLED
 *
 * While this is `false`, `/admin` and `/api/admin` are reachable without
 * signing in. Flip to `true` to restore the check below.
 *
 * See convex/lib/auth.ts for the full re-enable checklist (three constants).
 */
const ADMIN_GATE_ENABLED = false;

export default clerkMiddleware(async (auth, req: NextRequest) => {
  const url = req.nextUrl.clone();
  const host = req.headers.get("host") ?? "";

  const isAdminSurface =
    url.pathname === "/admin" ||
    url.pathname.startsWith("/admin/") ||
    url.pathname.startsWith("/api/admin");

  if (ADMIN_DISABLED && isAdminSurface) {
    return new NextResponse("Not found", { status: 404 });
  }

  const isPwaHost = host === "scan.openaisle.app";

  // Allow Clerk routes through without forcing auth (otherwise sign-in breaks)
  const isClerkRoute =
    url.pathname.startsWith("/sign-in") ||
    url.pathname.startsWith("/sign-up") ||
    url.pathname.startsWith("/sso-callback") ||
    url.pathname.startsWith("/clerk");

  if (isPwaHost) {
    // Require auth for everything on the PWA host except Clerk's own endpoints
    if (!isClerkRoute) {
      await auth.protect();
    }

    // Root of scan.openaisle.app should serve /scan
    if (url.pathname === "/") {
      url.pathname = "/scan";
      return NextResponse.rewrite(url);
    }
  }

  /**
   * The admin dashboard and its API are not host-scoped, so the PWA branch
   * above never covered them. Require a signed-in user here on every host;
   * whether that user is actually an admin is decided by lib/adminAuth.ts
   * (API routes) and convex/lib/auth.ts `requireAdmin` (data layer), which
   * are the checks that matter. This one just keeps anonymous traffic out.
   *
   * ⚠️ TEMPORARY — disabled via ADMIN_GATE_ENABLED below. Re-enable together
   * with the matching constants in convex/lib/auth.ts and lib/adminAuth.ts.
   */
  if (ADMIN_GATE_ENABLED && isAdminSurface) {
    await auth.protect();
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
