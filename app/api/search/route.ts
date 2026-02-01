/**
 * Open Food Facts Search API Proxy
 *
 * Proxies search requests to OFF API to avoid CORS issues
 * and set proper User-Agent header.
 *
 * GET /api/search?search_terms=...&categories_tags=...&page=1&page_size=24
 */

import { NextRequest, NextResponse } from "next/server";

const OFF_API_BASE = "https://world.openfoodfacts.org/api/v2";
const USER_AGENT = "OpenAisle - Web - Version 1.0 - https://openaisle.app";
const TIMEOUT_MS = 5000;

// Allowed search parameters (whitelist for security)
const ALLOWED_PARAMS = new Set([
  "search_terms",
  "categories_tags",
  "categories_tags_en",
  "brands_tags",
  "labels_tags",
  "allergens_tags",
  "traces_tags",
  "countries_tags",
  "stores_tags",
  "nutrition_grades_tags",
  "nova_groups_tags",
  "code",
  "page",
  "page_size",
  "sort_by",
  "fields",
]);

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  
  // Build OFF API URL with allowed parameters
  const offUrl = new URL(`${OFF_API_BASE}/search`);
  
  // Default to US products only
  if (!searchParams.has("countries_tags")) {
    offUrl.searchParams.set("countries_tags", "en:united-states");
  }
  
  // Default fields for performance
  if (!searchParams.has("fields")) {
    offUrl.searchParams.set(
      "fields",
      "code,product_name,product_name_en,brands,quantity,image_front_small_url,image_front_thumb_url,categories_tags,nutriscore_grade,nova_group,countries_tags"
    );
  }
  
  // Copy allowed parameters
  searchParams.forEach((value, key) => {
    if (ALLOWED_PARAMS.has(key) && value) {
      offUrl.searchParams.set(key, value);
    }
  });
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
  
  try {
    const response = await fetch(offUrl.toString(), {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        "Accept": "application/json",
      },
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      return NextResponse.json(
        { success: false, error: `OFF API error: ${response.status}` },
        { status: response.status }
      );
    }
    
    const data = await response.json();
    
    return NextResponse.json({
      success: true,
      count: data.count,
      page: data.page,
      page_count: data.page_count,
      page_size: data.page_size,
      products: data.products,
    });
    
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (error instanceof Error && error.name === "AbortError") {
      return NextResponse.json(
        { success: false, error: "Request timeout" },
        { status: 504 }
      );
    }
    
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
