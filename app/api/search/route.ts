/**
 * Open Food Facts Search API Proxy
 *
 * Proxies search requests to OFF API to avoid CORS issues
 * and set proper User-Agent header.
 *
 * GET /api/search?search_terms=...&categories_tags=...&page=1&page_size=24
 */

import { NextRequest, NextResponse } from "next/server";

const OFF_API_BASE = "https://world.openfoodfacts.org";
const USER_AGENT = "OpenAisle - Web - Version 1.0 - https://openaisle.app";
const TIMEOUT_MS = 8000;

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
  const searchTerms = searchParams.get("search_terms") || "";
  
  // Check if search terms look like a barcode (all digits, 8-14 chars)
  const isBarcode = /^\d{8,14}$/.test(searchTerms.trim());
  
  if (isBarcode) {
    // For barcodes, use the product API instead of search
    // This gives exact matches instead of fuzzy text search
    const barcodeUrl = `${OFF_API_BASE}/api/v2/product/${searchTerms.trim()}.json`;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
    
    try {
      const response = await fetch(barcodeUrl, {
        headers: {
          "User-Agent": USER_AGENT,
          "Accept": "application/json",
        },
        signal: controller.signal,
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        return NextResponse.json({
          success: true,
          count: 0,
          products: [],
        });
      }
      
      const data = await response.json();
      
      if (data.status === 1 && data.product) {
        // Return single product as array
        return NextResponse.json({
          success: true,
          count: 1,
          page: 1,
          page_count: 1,
          page_size: 1,
          products: [data.product],
        });
      }
      
      return NextResponse.json({
        success: true,
        count: 0,
        products: [],
      });
      
    } catch {
      // Error handling
      clearTimeout(timeoutId);
      return NextResponse.json({
        success: true,
        count: 0,
        products: [],
      });
    }
  }
  
  // For text search, use the cgi search endpoint (better relevance)
  const offUrl = new URL(`${OFF_API_BASE}/cgi/search.pl`);
  
  // Required parameters for cgi search
  offUrl.searchParams.set("search_simple", "1");
  offUrl.searchParams.set("action", "process");
  offUrl.searchParams.set("json", "1");
  
  // Add search terms
  if (searchTerms) {
    offUrl.searchParams.set("search_terms", searchTerms);
  }
  
  // Default to US products for more relevant results
  if (!searchParams.has("countries_tags")) {
    offUrl.searchParams.set("tagtype_0", "countries");
    offUrl.searchParams.set("tag_contains_0", "contains");
    offUrl.searchParams.set("tag_0", "united-states");
  }
  
  // Sort by popularity for better results
  offUrl.searchParams.set("sort_by", "unique_scans_n");
  
  // Page and page size
  offUrl.searchParams.set("page", searchParams.get("page") || "1");
  offUrl.searchParams.set("page_size", searchParams.get("page_size") || "20");
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
  
  try {
    console.log(`[OFF Search] Fetching: ${offUrl.toString()}`);
    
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
    
    // Filter out products without names
    const filteredProducts = (data.products || []).filter(
      (p: Record<string, unknown>) => p.product_name || p.product_name_en
    );
    
    return NextResponse.json({
      success: true,
      count: data.count || filteredProducts.length,
      page: data.page || 1,
      page_count: data.page_count || 1,
      page_size: data.page_size || 20,
      products: filteredProducts,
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
