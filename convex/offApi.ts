"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";
import { lookupBarcodeOnline, type BarcodeLookup } from "../lib/barcodeLookup";

const USER_AGENT = "OpenAisle - Web - Version 1.0 - https://openaisle.app";

// ============================================
// TYPES
// ============================================

interface OFFSearchProduct {
  code: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  quantity?: string;
  image_front_small_url?: string;
  image_front_thumb_url?: string;
  categories_tags?: string[];
}

// ============================================
// ACTIONS
// ============================================

/**
 * Look up a product by barcode in the public databases.
 * This runs on Convex servers, not your local machine.
 */
export const lookupBarcode = action({
  args: { barcode: v.string() },
  handler: async (_ctx, { barcode }): Promise<BarcodeLookup> => lookupBarcodeOnline(barcode),
});

/**
 * Search for products in Open Food Facts.
 * For text queries, uses the search API.
 * For barcodes (8-14 digits), uses direct barcode lookup.
 */
export const searchProducts = action({
  args: { 
    query: v.string(),
    page: v.optional(v.number()),
    pageSize: v.optional(v.number()),
  },
  handler: async (ctx, { query, page = 1, pageSize = 20 }): Promise<{
    success: boolean;
    count: number;
    products: OFFSearchProduct[];
    error?: string;
  }> => {
    const searchTerms = query.trim();
    
    if (!searchTerms) {
      return { success: true, count: 0, products: [] };
    }
    
    // Check if search terms look like a barcode (all digits, 8-14 chars)
    const isBarcode = /^\d{8,14}$/.test(searchTerms);
    
    if (isBarcode) {
      // For barcodes, use the product API instead of search
      const barcodeUrl = `https://world.openfoodfacts.org/api/v2/product/${searchTerms}.json?product_type=all`;
      
      try {
        const response = await fetch(barcodeUrl, {
          headers: { "User-Agent": USER_AGENT },
        });
        
        if (!response.ok) {
          return { success: true, count: 0, products: [] };
        }
        
        const data = await response.json();
        
        if (data.status === 1 && data.product) {
          return {
            success: true,
            count: 1,
            products: [data.product],
          };
        }
        
        return { success: true, count: 0, products: [] };
        
      } catch {
        return { success: true, count: 0, products: [] };
      }
    }
    
    // For text search, use the cgi search endpoint
    const offUrl = new URL("https://world.openfoodfacts.org/cgi/search.pl");
    offUrl.searchParams.set("search_simple", "1");
    offUrl.searchParams.set("action", "process");
    offUrl.searchParams.set("json", "1");
    offUrl.searchParams.set("search_terms", searchTerms);
    offUrl.searchParams.set("tagtype_0", "countries");
    offUrl.searchParams.set("tag_contains_0", "contains");
    offUrl.searchParams.set("tag_0", "united-states");
    offUrl.searchParams.set("sort_by", "unique_scans_n");
    offUrl.searchParams.set("page", String(page));
    offUrl.searchParams.set("page_size", String(pageSize));
    
    try {
      console.log(`[OFF Search] Fetching: ${offUrl.toString()}`);
      
      const response = await fetch(offUrl.toString(), {
        headers: { "User-Agent": USER_AGENT },
      });
      
      if (!response.ok) {
        return { success: false, count: 0, products: [], error: `OFF API error: ${response.status}` };
      }
      
      const data = await response.json();
      
      // Filter out products without names
      const filteredProducts = (data.products || []).filter(
        (p: Record<string, unknown>) => p.product_name || p.product_name_en
      );
      
      return {
        success: true,
        count: data.count || filteredProducts.length,
        products: filteredProducts,
      };
      
    } catch (error) {
      console.error('[OFF Search] Error:', error);
      return { success: false, count: 0, products: [], error: "Search failed" };
    }
  },
});
