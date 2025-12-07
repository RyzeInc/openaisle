// proxy.ts
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export default clerkMiddleware(async (auth, req: NextRequest) => {
  // Protect the /scan route: redirect unauthenticated users to Clerk sign-in
  const isScanRoute = createRouteMatcher(["/scan(.*)"]);
  const { isAuthenticated, redirectToSignIn } = await auth();

  if (!isAuthenticated && isScanRoute(req)) {
    return redirectToSignIn();
  }

  const url = req.nextUrl.clone();
  const host = req.headers.get("host") ?? "";

  // If the request is to scan.openaisle.app at root, serve /scan
  if (host === "scan.openaisle.app" && url.pathname === "/") {
    url.pathname = "/scan";
    return NextResponse.rewrite(url);
  }

  // All other routes continue as normal
  return NextResponse.next();
});

export const config = {
  matcher: [
    // Skip Next.js internals and all static files, unless found in search params
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes
    "/(api|trpc)(.*)",
  ],
};
