/**
 * Image optimization utilities with timeout and fallback handling
 * Handles 504 errors from slow upstream image servers
 */

import { cache } from "react";

// Simple placeholder image (transparent 1x1 PNG)
const PLACEHOLDER_IMAGE = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

// Cache image URL availability for 1 hour per session
const imageUrlCache = new Map<string, { available: boolean; timestamp: number }>();
const CACHE_TTL = 60 * 60 * 1000; // 1 hour

/**
 * Check if an image URL is accessible with timeout
 * Caches results to avoid repeated requests to slow servers
 */
export const checkImageUrl = cache(
  async (
    url: string,
    timeoutMs: number = 3000
  ): Promise<{ available: boolean; url: string }> => {
    if (!url) {
      return { available: false, url: PLACEHOLDER_IMAGE };
    }

    // Check cache first
    const cached = imageUrlCache.get(url);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return {
        available: cached.available,
        url: cached.available ? url : PLACEHOLDER_IMAGE,
      };
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      const response = await fetch(url, {
        method: "HEAD",
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const available = response.ok;
      imageUrlCache.set(url, { available, timestamp: Date.now() });

      return {
        available,
        url: available ? url : PLACEHOLDER_IMAGE,
      };
    } catch (error) {
      // Cache failure (timeout or network error)
      imageUrlCache.set(url, { available: false, timestamp: Date.now() });

      console.warn(`Image URL check failed for ${url}:`, error);
      return { available: false, url: PLACEHOLDER_IMAGE };
    }
  }
);

/**
 * Get optimized image URL with fallback
 * Returns the provided URL if accessible, otherwise returns placeholder
 */
export async function getOptimizedImageUrl(
  url: string | undefined | null,
  timeoutMs: number = 2000
): Promise<string> {
  if (!url) {
    return PLACEHOLDER_IMAGE;
  }

  try {
    const result = await checkImageUrl(url, timeoutMs);
    return result.url;
  } catch (error) {
    console.error("Error optimizing image URL:", error);
    return PLACEHOLDER_IMAGE;
  }
}

/**
 * Generate srcSet with timeout-aware fallbacks
 * Useful for responsive images
 */
export function generateImageSrcSet(
  baseUrl: string,
  sizes: number[] = [400, 800, 1200]
): string {
  if (!baseUrl) return "";

  // For OpenFoodFacts URLs, we can modify them to get different sizes
  if (baseUrl.includes("images.openfoodfacts.org")) {
    return sizes
      .map((size) => {
        // OpenFoodFacts uses pattern like: .400.jpg for 400px
        const sizedUrl = baseUrl.replace(/\.\d+\.jpg/, `.${size}.jpg`);
        return `${sizedUrl} ${size}w`;
      })
      .join(", ");
  }

  return baseUrl;
}

/**
 * Preload image with timeout
 * Useful for critical images
 */
export async function preloadImage(url: string, timeoutMs: number = 5000): Promise<boolean> {
  if (!url) return false;

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const img = new Image();
    let resolved = false;

    return new Promise((resolve) => {
      const cleanup = () => {
        clearTimeout(timeoutId);
        if (!resolved) {
          resolved = true;
          resolve(false);
        }
      };

      img.onload = () => {
        cleanup();
        if (!resolved) {
          resolved = true;
          resolve(true);
        }
      };

      img.onerror = () => {
        cleanup();
        if (!resolved) {
          resolved = true;
          resolve(false);
        }
      };

      img.src = url;

      // Add timeout
      setTimeout(() => {
        cleanup();
      }, timeoutMs);
    });
  } catch (error) {
    console.warn("Preload image failed:", error);
    return false;
  }
}

/**
 * Get placeholder image
 */
export function getPlaceholderImage(): string {
  return PLACEHOLDER_IMAGE;
}

/**
 * Clear image URL cache
 */
export function clearImageCache(): void {
  imageUrlCache.clear();
}
