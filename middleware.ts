import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  const host = request.headers.get("host") || "";

  // If the request is coming to scan.openaisle.app at the root path,
  // rewrite it internally to /scan
  if (host === "scan.openaisle.app" && url.pathname === "/") {
    url.pathname = "/scan";
    return NextResponse.rewrite(url);
  }

  // All other requests continue as normal
  return NextResponse.next();
}

// Only run this middleware on the root path
export const config = {
  matcher: ["/"],
};
