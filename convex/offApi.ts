"use node";

import { action } from "./_generated/server";
import { v } from "convex/values";

const USER_AGENT = "OpenAisle - Web - Version 1.0 - https://openaisle.app";
const TIMEOUT_MS = 8000;

// ============================================
// TYPES
// ============================================

interface TransformedProduct {
  upc: string;
  name: string;
  brand?: string;
  sizeText?: string;
  servingSize?: string;
  productType: "food" | "beauty" | "petfood" | "products" | "other";
  categories?: string[];
  imageUrls: {
    front?: string;
    frontSmall?: string;
    frontThumb?: string;
    ingredients?: string;
    nutrition?: string;
  };
  nutrition?: {
    calories100g?: number;
    caloriesServing?: number;
    fat100g?: number;
    fatServing?: number;
    saturatedFat100g?: number;
    saturatedFatServing?: number;
    carbs100g?: number;
    carbsServing?: number;
    sugars100g?: number;
    sugarsServing?: number;
    fiber100g?: number;
    fiberServing?: number;
    protein100g?: number;
    proteinServing?: number;
    sodium100g?: number;
    sodiumServing?: number;
  };
  nutriscoreGrade?: string;
  nutriscoreScore?: number;
  novaGroup?: number;
  ingredientsText?: string;
  allergens?: string[];
  traces?: string[];
  offLastModifiedT: number;
  offCreatedT?: number;
  offCompleteness?: number;
  isUSProduct: boolean;
}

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
// HELPER FUNCTIONS
// ============================================

function transformOFFProduct(offProduct: Record<string, unknown>, source: string): TransformedProduct {
  const p = offProduct;
  
  // Determine product type based on source database
  let productType: "food" | "beauty" | "petfood" | "products" | "other" = "food";
  if (source.includes("obf")) productType = "beauty";
  else if (source.includes("opf")) productType = "petfood";
  else if (source.includes("opff")) productType = "products";

  // Check if it's a US product
  const countries = (p.countries_tags as string[] | undefined) ?? [];
  const isUSProduct = countries.some((c: string) => 
    c.includes("united-states") || c.includes("en:us") || c === "en:united-states"
  );

  // Extract nutrition data
  const nutriments = (p.nutriments as Record<string, unknown>) ?? {};
  const nutrition = {
    calories100g: nutriments["energy-kcal_100g"] as number | undefined,
    caloriesServing: nutriments["energy-kcal_serving"] as number | undefined,
    fat100g: nutriments["fat_100g"] as number | undefined,
    fatServing: nutriments["fat_serving"] as number | undefined,
    saturatedFat100g: nutriments["saturated-fat_100g"] as number | undefined,
    saturatedFatServing: nutriments["saturated-fat_serving"] as number | undefined,
    carbs100g: nutriments["carbohydrates_100g"] as number | undefined,
    carbsServing: nutriments["carbohydrates_serving"] as number | undefined,
    sugars100g: nutriments["sugars_100g"] as number | undefined,
    sugarsServing: nutriments["sugars_serving"] as number | undefined,
    fiber100g: nutriments["fiber_100g"] as number | undefined,
    fiberServing: nutriments["fiber_serving"] as number | undefined,
    protein100g: nutriments["proteins_100g"] as number | undefined,
    proteinServing: nutriments["proteins_serving"] as number | undefined,
    sodium100g: nutriments["sodium_100g"] as number | undefined,
    sodiumServing: nutriments["sodium_serving"] as number | undefined,
  };

  // Extract allergens
  const allergensHierarchy = (p.allergens_hierarchy as string[] | undefined) ?? [];
  const allergens = allergensHierarchy.map((a: string) => a.replace(/^en:/, ""));
  
  const tracesHierarchy = (p.traces_hierarchy as string[] | undefined) ?? [];
  const traces = tracesHierarchy.map((t: string) => t.replace(/^en:/, ""));

  // Extract categories - keep the en: prefix to match our productCategories.offTag format
  // OFF returns categories in hierarchical order (most general to most specific)
  // e.g., ["en:beverages", "en:carbonated-drinks", "en:sodas", "en:colas"]
  const categoriesHierarchy = (p.categories_hierarchy as string[] | undefined) ?? [];
  // Keep en: prefix for matching against our taxonomy, filter out non-en tags
  const categories = categoriesHierarchy.filter((c: string) => c.startsWith("en:"));

  // Build size text from quantity
  const quantity = p.quantity as string | undefined;
  const servingSize = p.serving_size as string | undefined;

  return {
    upc: (p.code as string) ?? "",
    name: (p.product_name as string) ?? (p.product_name_en as string) ?? "Unknown Product",
    brand: (p.brands as string) ?? undefined,
    sizeText: quantity,
    servingSize,
    productType,
    categories: categories.length > 0 ? categories : undefined,
    imageUrls: {
      front: p.image_front_url as string | undefined,
      frontSmall: p.image_front_small_url as string | undefined,
      frontThumb: p.image_front_thumb_url as string | undefined,
      ingredients: p.image_ingredients_url as string | undefined,
      nutrition: p.image_nutrition_url as string | undefined,
    },
    nutrition,
    nutriscoreGrade: p.nutriscore_grade as string | undefined,
    nutriscoreScore: p.nutriscore_score as number | undefined,
    novaGroup: p.nova_group as number | undefined,
    ingredientsText: p.ingredients_text as string | undefined,
    allergens: allergens.length > 0 ? allergens : undefined,
    traces: traces.length > 0 ? traces : undefined,
    offLastModifiedT: (p.last_modified_t as number) ?? Date.now() / 1000,
    offCreatedT: p.created_t as number | undefined,
    offCompleteness: p.completeness as number | undefined,
    isUSProduct,
  };
}

// ============================================
// ACTIONS
// ============================================

/**
 * Look up a product by barcode from Open Food Facts API.
 * This runs on Convex servers, not your local machine.
 */
export const lookupBarcode = action({
  args: { barcode: v.string() },
  handler: async (ctx, { barcode }): Promise<{
    found: boolean;
    source: string;
    error?: string;
    product?: TransformedProduct;
  }> => {
    // Validate barcode format
    if (!/^\d{8,14}$/.test(barcode)) {
      return { found: false, source: "validation", error: "Invalid barcode format" };
    }
    
    console.log(`[OFF API] Looking up barcode: ${barcode}`);
    
    // Query multiple OFF databases in parallel for maximum coverage
    const databases = [
      'world',           // Global database (most comprehensive)
      'world-obf',       // Open Beauty Facts (cosmetics)
      'world-opf',       // Open Pet Food Facts
      'world-opff',      // Open Products Facts (non-food)
    ];
    
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);
    
    try {
      const fetches = databases.map(async (db) => {
        const url = `https://${db === 'world' ? 'world' : db}.openfoodfacts.org/api/v2/product/${barcode}.json`;
        
        try {
          const response = await fetch(url, {
            signal: controller.signal,
            headers: {
              'User-Agent': USER_AGENT,
            },
          });
          
          if (!response.ok) {
            return null;
          }
          
          const data = await response.json();
          
          if (data.status === 1 && data.product) {
            return { db, product: data.product };
          }
          return null;
        } catch {
          return null;
        }
      });
      
      const results = await Promise.all(fetches);
      const found = results.find((r) => r !== null);
      
      clearTimeout(timeout);
      
      if (found) {
        console.log(`[OFF API] Found product: ${found.product.product_name} from ${found.db}`);
        const transformed = transformOFFProduct(found.product, found.db);
        return {
          found: true,
          source: found.db,
          product: transformed,
        };
      }
      
      console.log(`[OFF API] Product not found in any database`);
      return { found: false, source: "openfoodfacts" };
      
    } catch (error) {
      clearTimeout(timeout);
      console.error('[OFF API] Error:', error);
      return { found: false, source: "error", error: "Failed to fetch product data" };
    }
  },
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
      const barcodeUrl = `https://world.openfoodfacts.org/api/v2/product/${searchTerms}.json`;
      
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
