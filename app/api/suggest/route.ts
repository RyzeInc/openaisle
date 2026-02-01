/**
 * Open Food Facts Taxonomy Suggestions API Proxy
 *
 * Proxies taxonomy suggestion requests to OFF suggest.pl
 * Used for autocomplete on categories, brands, ingredients, etc.
 *
 * GET /api/suggest?tagtype=categories&term=bev&limit=10
 */

import { NextRequest, NextResponse } from "next/server";

const SUGGEST_BASE = "https://world.openfoodfacts.org/cgi/suggest.pl";
const USER_AGENT = "OpenAisle - Web - Version 1.0 - https://openaisle.app";
const TIMEOUT_MS = 3000;

// Allowed tag types (whitelist for security)
const ALLOWED_TAG_TYPES = new Set([
  "categories",
  "brands",
  "labels",
  "ingredients",
  "allergens",
  "traces",
  "stores",
  "countries",
  "origins",
  "packaging_shapes",
  "packaging_materials",
  "languages",
  "states",
  "nutrients",
  "emb_codes",
]);

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  
  const tagType = searchParams.get("tagtype");
  const term = searchParams.get("term") ?? "";
  const limit = Math.min(parseInt(searchParams.get("limit") ?? "10", 10), 50);
  
  // Validate tag type
  if (!tagType || !ALLOWED_TAG_TYPES.has(tagType)) {
    return NextResponse.json(
      { success: false, error: `Invalid tagtype. Allowed: ${Array.from(ALLOWED_TAG_TYPES).join(", ")}` },
      { status: 400 }
    );
  }
  
  // Build suggest URL
  const suggestUrl = new URL(SUGGEST_BASE);
  suggestUrl.searchParams.set("tagtype", tagType);
  suggestUrl.searchParams.set("term", term);
  suggestUrl.searchParams.set("limit", String(limit));
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
  
  try {
    const response = await fetch(suggestUrl.toString(), {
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
    
    // suggest.pl returns a JSON array of strings
    const suggestions: string[] = await response.json();
    
    return NextResponse.json({
      success: true,
      tagtype: tagType,
      term,
      suggestions,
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
