import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export default clerkMiddleware(async (auth, req: NextRequest) => {
  const url = req.nextUrl.clone();
  const host = req.headers.get("host") ?? "";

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

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
