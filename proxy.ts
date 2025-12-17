import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const isPublicRoute = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)"]);

export default clerkMiddleware(async (auth, req: NextRequest) => {
  const url = req.nextUrl.clone();
  const host = req.headers.get("host") ?? "";

  const isScanHost = host.startsWith("scan.openaisle.app");

  // Require auth for the PWA host (everything except sign-in/up)
  if (isScanHost && !isPublicRoute(req)) {
    await auth.protect();
  }

  // If the request is to scan.openaisle.app at root, serve /scan
  if (isScanHost && url.pathname === "/") {
    url.pathname = "/scan";
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
