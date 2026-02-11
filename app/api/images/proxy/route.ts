import { NextRequest, NextResponse } from "next/server";

/**
 * API route for proxying images with timeout handling
 * Prevents 504 errors from upstream servers by implementing timeouts
 * Usage: /api/images/proxy?url=<encoded-url>
 */

const DEFAULT_TIMEOUT = 5000; // 5 seconds
const MAX_TIMEOUT = 30000; // 30 seconds max

// Cache successful image fetches
const imageCache = new Map<
  string,
  {
    buffer: ArrayBuffer;
    contentType: string;
    timestamp: number;
  }
>();

const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get("url");
    const timeoutStr = searchParams.get("timeout");

    if (!url) {
      return NextResponse.json(
        { error: "Missing url parameter" },
        { status: 400 }
      );
    }

    // Validate URL is from allowed origins
    const allowedOrigins = ["images.openfoodfacts.org"];
    const urlObj = new URL(url);
    if (!allowedOrigins.some((origin) => urlObj.hostname.includes(origin))) {
      return NextResponse.json(
        { error: "URL origin not allowed" },
        { status: 403 }
      );
    }

    // Parse timeout
    const timeout = Math.min(
      parseInt(timeoutStr || DEFAULT_TIMEOUT.toString()),
      MAX_TIMEOUT
    );

    // Check cache first
    const cached = imageCache.get(url);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return new NextResponse(cached.buffer, {
        headers: {
          "Content-Type": cached.contentType,
          "Cache-Control": "public, max-age=86400",
        },
      });
    }

    // Fetch image with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent":
            "Mozilla/5.0 (compatible; OpenAisle/1.0; +https://openaisle.app)",
        },
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        return NextResponse.json(
          { error: `Upstream error: ${response.status}` },
          { status: response.status }
        );
      }

      const contentType =
        response.headers.get("content-type") || "image/jpeg";
      const buffer = await response.arrayBuffer();

      // Cache the result
      imageCache.set(url, {
        buffer,
        contentType,
        timestamp: Date.now(),
      });

      return new NextResponse(buffer, {
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=86400",
        },
      });
    } catch (error) {
      clearTimeout(timeoutId);

      if ((error as Error).name === "AbortError") {
        return NextResponse.json(
          { error: "Image fetch timeout" },
          { status: 504 }
        );
      }

      throw error;
    }
  } catch (error) {
    console.error("Image proxy error:", error);
    return NextResponse.json(
      { error: "Failed to proxy image" },
      { status: 500 }
    );
  }
}

/**
 * Optional: Route to check image availability without fetching full image
 */
export async function HEAD(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get("url");

    if (!url) {
      return NextResponse.json(
        { error: "Missing url parameter" },
        { status: 400 }
      );
    }

    const urlObj = new URL(url);
    const allowedOrigins = ["images.openfoodfacts.org"];
    if (!allowedOrigins.some((origin) => urlObj.hostname.includes(origin))) {
      return NextResponse.json(
        { error: "URL origin not allowed" },
        { status: 403 }
      );
    }

    const timeout = 3000;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
      const response = await fetch(url, {
        method: "HEAD",
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      return new NextResponse(null, {
        status: response.status,
        headers: {
          "Content-Type": response.headers.get("content-type") || "image/jpeg",
          "Cache-Control": "public, max-age=3600",
        },
      });
    } catch (error) {
      clearTimeout(timeoutId);

      if ((error as Error).name === "AbortError") {
        return new NextResponse(null, { status: 504 });
      }

      throw error;
    }
  } catch (error) {
    console.error("Image HEAD error:", error);
    return new NextResponse(null, { status: 500 });
  }
}
