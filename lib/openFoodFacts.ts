/**
 * Open Food Facts API Client
 *
 * Fetches product data from Open Food Facts API for US grocery products.
 * This is a thin client - caching and storage happens in Convex.
 */

// ============================================
// TYPES - OFF API Response
// ============================================

export interface OFFNutriments {
  energy_kcal_100g?: number;
  energy_kcal_serving?: number;
  fat_100g?: number;
  fat_serving?: number;
  saturated_fat_100g?: number;
  saturated_fat_serving?: number;
  carbohydrates_100g?: number;
  carbohydrates_serving?: number;
  sugars_100g?: number;
  sugars_serving?: number;
  fiber_100g?: number;
  fiber_serving?: number;
  proteins_100g?: number;
  proteins_serving?: number;
  salt_100g?: number;
  salt_serving?: number;
  sodium_100g?: number;
  sodium_serving?: number;
}

export interface OFFProduct {
  code: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  brands_tags?: string[];
  quantity?: string; // e.g., "16 oz", "1 lb"
  serving_size?: string;
  
  // Categories
  categories?: string;
  categories_tags?: string[];
  categories_hierarchy?: string[];
  
  // Images
  image_url?: string;
  image_front_url?: string;
  image_front_small_url?: string;
  image_front_thumb_url?: string;
  image_ingredients_url?: string;
  image_nutrition_url?: string;
  selected_images?: {
    front?: {
      display?: { en?: string };
      small?: { en?: string };
      thumb?: { en?: string };
    };
    ingredients?: {
      display?: { en?: string };
    };
    nutrition?: {
      display?: { en?: string };
    };
  };
  
  // Nutrition
  nutriments?: OFFNutriments;
  nutriscore_grade?: string; // "a", "b", "c", "d", "e"
  nutriscore_score?: number;
  nova_group?: number; // 1-4 (food processing level)
  
  // Location/availability
  countries?: string;
  countries_tags?: string[];
  stores?: string;
  stores_tags?: string[];
  
  // Ingredients
  ingredients_text?: string;
  ingredients_text_en?: string;
  allergens?: string;
  allergens_tags?: string[];
  traces?: string;
  traces_tags?: string[];
  
  // Metadata
  last_modified_t?: number;
  created_t?: number;
  completeness?: number;
}

export interface OFFApiResponse {
  code: string;
  status: 0 | 1;
  status_verbose: string;
  product?: OFFProduct;
}

// ============================================
// PRODUCT TYPES (maps to OFF databases)
// ============================================

export type ProductType = "food" | "beauty" | "petfood" | "products" | "other";

// ============================================
// NORMALIZED PRODUCT TYPE (for our DB)
// ============================================

export interface NormalizedOFFProduct {
  upc: string;
  name: string;
  brand?: string;
  sizeText?: string;
  servingSize?: string;
  
  // Product type/department (inferred from categories)
  productType: ProductType;
  
  // Categories - stored as EN-only tags (e.g., "en:beverages", "en:sodas")
  categories?: string[];
  
  // Images - we'll resize and store these
  imageUrls: {
    front?: string;
    frontSmall?: string;
    frontThumb?: string;
    ingredients?: string;
    nutrition?: string;
  };
  
  // Nutrition (stored as JSON)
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
  
  // Ingredients & allergens
  ingredientsText?: string;
  allergens?: string[];
  traces?: string[];
  
  // Metadata
  offLastModifiedT: number;
  offCreatedT?: number;
  offCompleteness?: number;
  
  // US availability indicator
  isUSProduct: boolean;
}

// ============================================
// API CLIENT
// ============================================

const OFF_API_BASE = "https://world.openfoodfacts.org/api/v2";
const USER_AGENT = "OpenAisle - Web - Version 1.0 - https://openaisle.app";
const TIMEOUT_MS = 3000;

/**
 * Check if product is available in the United States
 */
function isUSProduct(product: OFFProduct): boolean {
  const countriesTags = product.countries_tags ?? [];
  const countries = (product.countries ?? "").toLowerCase();
  
  return (
    countriesTags.some(tag => 
      tag === "en:united-states" || 
      tag === "en:us" ||
      tag.includes("united-states")
    ) ||
    countries.includes("united states") ||
    countries.includes("usa") ||
    countries.includes("u.s.")
  );
}

/**
 * Infer product type (department) from OFF categories
 * 
 * OFF categories are hierarchical, and top-level categories can indicate
 * which "database" a product belongs to:
 * - Beauty: Personal care, Cosmetics, Hygiene, Hair care, Skincare, etc.
 * - Petfood: Cat food, Dog food, Bird food, Fish food, Pet treats, etc.
 * - Products: Cleaning products, Household items, etc.
 * - Food: Everything else (beverages, snacks, dairy, etc.)
 */
function inferProductType(categoriesTags?: string[]): ProductType {
  if (!categoriesTags || categoriesTags.length === 0) {
    return "other";
  }
  
  const categories = categoriesTags.map(c => c.toLowerCase());
  
  // Beauty/Personal care indicators
  const beautyKeywords = [
    "en:personal-care", "en:cosmetics", "en:hygiene", "en:beauty",
    "en:hair-care", "en:hair-products", "en:shampoos", "en:conditioners",
    "en:skincare", "en:skin-care", "en:face-care", "en:body-care",
    "en:deodorants", "en:perfumes", "en:fragrances", "en:makeup",
    "en:lipsticks", "en:nail-polish", "en:soaps", "en:shower-gels",
    "en:toothpastes", "en:oral-care", "en:dental-care",
    "en:sunscreen", "en:sun-protection", "en:moisturizers",
  ];
  
  // Pet food indicators
  const petfoodKeywords = [
    "en:pet-food", "en:cat-food", "en:dog-food", "en:bird-food",
    "en:fish-food", "en:pet-treats", "en:cat-treats", "en:dog-treats",
    "en:pet-snacks", "en:animal-food", "en:pets",
  ];
  
  // General products (non-food, non-beauty, non-pet)
  const productsKeywords = [
    "en:cleaning-products", "en:household", "en:household-products",
    "en:laundry", "en:detergents", "en:dishwashing",
    "en:air-fresheners", "en:paper-products", "en:tissues",
  ];
  
  // Check in order of specificity
  if (categories.some(cat => beautyKeywords.some(kw => cat.includes(kw.replace("en:", ""))))) {
    return "beauty";
  }
  
  if (categories.some(cat => petfoodKeywords.some(kw => cat.includes(kw.replace("en:", ""))))) {
    return "petfood";
  }
  
  if (categories.some(cat => productsKeywords.some(kw => cat.includes(kw.replace("en:", ""))))) {
    return "products";
  }
  
  // Default to food for anything else that has categories
  return "food";
}

/**
 * Normalize OFF product data to our format
 */
export function normalizeOFFProduct(product: OFFProduct): NormalizedOFFProduct {
  // Get the best available name
  const name = 
    product.product_name_en || 
    product.product_name || 
    `Product ${product.code}`;
  
  // Get brand (first one if multiple)
  const brand = product.brands?.split(",")[0]?.trim();
  
  // Get images - prefer English versions, fall back to generic
  const selectedImages = product.selected_images;
  const imageUrls = {
    front: 
      selectedImages?.front?.display?.en ||
      product.image_front_url ||
      product.image_url,
    frontSmall:
      selectedImages?.front?.small?.en ||
      product.image_front_small_url,
    frontThumb:
      selectedImages?.front?.thumb?.en ||
      product.image_front_thumb_url,
    ingredients:
      selectedImages?.ingredients?.display?.en ||
      product.image_ingredients_url,
    nutrition:
      selectedImages?.nutrition?.display?.en ||
      product.image_nutrition_url,
  };
  
  // Normalize nutrition data
  const nutriments = product.nutriments;
  const nutrition = nutriments ? {
    calories100g: nutriments.energy_kcal_100g,
    caloriesServing: nutriments.energy_kcal_serving,
    fat100g: nutriments.fat_100g,
    fatServing: nutriments.fat_serving,
    saturatedFat100g: nutriments.saturated_fat_100g,
    saturatedFatServing: nutriments.saturated_fat_serving,
    carbs100g: nutriments.carbohydrates_100g,
    carbsServing: nutriments.carbohydrates_serving,
    sugars100g: nutriments.sugars_100g,
    sugarsServing: nutriments.sugars_serving,
    fiber100g: nutriments.fiber_100g,
    fiberServing: nutriments.fiber_serving,
    protein100g: nutriments.proteins_100g,
    proteinServing: nutriments.proteins_serving,
    sodium100g: nutriments.sodium_100g,
    sodiumServing: nutriments.sodium_serving,
  } : undefined;
  
  // Categories - keep as EN-only tags (e.g., "en:beverages", "en:sodas")
  // Filter to only include en: prefixed categories for consistency
  const categories = product.categories_tags?.filter(tag => tag.startsWith("en:"));
  
  // Infer product type from categories
  const productType = inferProductType(product.categories_tags);
  
  // Allergens - keep as en: tags
  const allergens = product.allergens_tags?.filter(tag => tag.startsWith("en:"));
  
  const traces = product.traces_tags?.filter(tag => tag.startsWith("en:"));
  
  return {
    upc: product.code,
    name,
    brand,
    sizeText: product.quantity,
    servingSize: product.serving_size,
    productType,
    categories,
    imageUrls,
    nutrition,
    nutriscoreGrade: product.nutriscore_grade,
    nutriscoreScore: product.nutriscore_score,
    novaGroup: product.nova_group,
    ingredientsText: product.ingredients_text_en || product.ingredients_text,
    allergens,
    traces,
    offLastModifiedT: (product.last_modified_t ?? Date.now() / 1000) * 1000, // Convert to ms
    offCreatedT: product.created_t ? product.created_t * 1000 : undefined,
    offCompleteness: product.completeness,
    isUSProduct: isUSProduct(product),
  };
}

/**
 * Validate barcode format (UPC-A, EAN-13, etc.)
 */
export function isValidBarcode(barcode: string): boolean {
  // Remove any whitespace
  const cleaned = barcode.replace(/\s/g, "");
  
  // Must be numeric
  if (!/^\d+$/.test(cleaned)) {
    return false;
  }
  
  // Common barcode lengths: UPC-A (12), EAN-13 (13), EAN-8 (8), UPC-E (6-8)
  const validLengths = [6, 7, 8, 12, 13, 14];
  return validLengths.includes(cleaned.length);
}

/**
 * Fetch product from Open Food Facts API
 * 
 * Note: This should be called from our Next.js API route (server-side)
 * to avoid CORS issues and to set proper User-Agent.
 */
export async function fetchOFFProduct(barcode: string): Promise<{
  found: boolean;
  product?: NormalizedOFFProduct;
  error?: string;
}> {
  if (!isValidBarcode(barcode)) {
    return { found: false, error: "Invalid barcode format" };
  }
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
  
  try {
    const response = await fetch(
      `${OFF_API_BASE}/product/${barcode}.json`,
      {
        method: "GET",
        headers: {
          "User-Agent": USER_AGENT,
          "Accept": "application/json",
        },
        signal: controller.signal,
      }
    );
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      if (response.status === 404) {
        return { found: false };
      }
      return { found: false, error: `API error: ${response.status}` };
    }
    
    const data: OFFApiResponse = await response.json();
    
    if (data.status !== 1 || !data.product) {
      return { found: false };
    }
    
    const normalized = normalizeOFFProduct(data.product);
    
    return { found: true, product: normalized };
    
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (error instanceof Error) {
      if (error.name === "AbortError") {
        return { found: false, error: "Request timeout" };
      }
      return { found: false, error: error.message };
    }
    
    return { found: false, error: "Unknown error" };
  }
}

// ============================================
// TYPES FOR CLIENT-SIDE USE
// ============================================

export interface ProductLookupResult {
  source: "database" | "openfoodfacts" | "not_found";
  product?: {
    id: string;
    upc: string;
    name: string;
    brand?: string;
    sizeText?: string;
    imageUrl?: string;
    isUSProduct?: boolean;
    moderationStatus?: "pending" | "approved" | "rejected";
  };
  requiresManualEntry?: boolean;
}

// ============================================
// SEARCH API TYPES - /api/v2/search
// ============================================

/**
 * OFF Search API Parameters
 * See: https://openfoodfacts.github.io/openfoodfacts-server/api/ref-v2/#get-/api/v2/search
 */
export interface OFFSearchParams {
  // Text search
  search_terms?: string;
  
  // Tag filters (can use _tags suffix variants)
  categories_tags?: string;
  categories_tags_en?: string;
  brands_tags?: string;
  labels_tags?: string;
  allergens_tags?: string;
  traces_tags?: string;
  countries_tags?: string; // e.g., "en:united-states"
  stores_tags?: string;
  nutrition_grades_tags?: string; // a, b, c, d, e
  nova_groups_tags?: string; // 1, 2, 3, 4
  
  // Specific barcodes
  code?: string; // comma-separated list of barcodes
  
  // Pagination
  page?: number;
  page_size?: number; // default 24, max 100
  
  // Sorting
  sort_by?: "popularity" | "product_name" | "created_t" | "last_modified_t" | "completeness" | "nutriscore_score" | "nova_group";
  
  // Fields to return (comma-separated)
  fields?: string;
}

/**
 * OFF Search Response
 */
export interface OFFSearchResponse {
  count: number;
  page: number;
  page_count: number;
  page_size: number;
  products: OFFProduct[];
  skip?: number;
}

/**
 * Simplified search result item for UI
 */
export interface OFFSearchResultItem {
  code: string;
  product_name?: string;
  brands?: string;
  quantity?: string;
  image_front_small_url?: string;
  image_front_thumb_url?: string;
  categories_tags?: string[];
  nutriscore_grade?: string;
  nova_group?: number;
  countries_tags?: string[];
}

// ============================================
// TAXONOMY SUGGESTIONS API TYPES - /api/v3/taxonomy_suggestions
// ============================================

/**
 * Taxonomy types for suggestions
 */
export type TaxonomyType = 
  | "categories"
  | "brands"
  | "labels"
  | "ingredients"
  | "allergens"
  | "traces"
  | "stores"
  | "countries"
  | "origins"
  | "packaging_shapes"
  | "packaging_materials"
  | "languages"
  | "states"
  | "nutrients";

/**
 * Suggestion item from taxonomy API
 */
export interface TaxonomySuggestion {
  id: string;
  text: string;
  taxonomy_name?: string;
}

// ============================================
// SEARCH API CLIENT
// ============================================

const OFF_SEARCH_BASE = "https://world.openfoodfacts.org";

/**
 * Build search URL with parameters
 */
function buildSearchUrl(params: OFFSearchParams): string {
  const url = new URL(`${OFF_SEARCH_BASE}/api/v2/search`);
  
  // Add US filter by default for our app
  if (!params.countries_tags) {
    url.searchParams.set("countries_tags", "en:united-states");
  }
  
  // Add parameters
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });
  
  return url.toString();
}

/**
 * Search products on Open Food Facts
 * 
 * @example
 * // Search for orange juice in US
 * const results = await searchOFFProducts({
 *   search_terms: "orange juice",
 *   page_size: 20,
 *   fields: "code,product_name,brands,image_front_small_url",
 * });
 */
export async function searchOFFProducts(params: OFFSearchParams): Promise<{
  success: boolean;
  data?: OFFSearchResponse;
  error?: string;
}> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
  
  try {
    // Set default fields if not specified for performance
    const searchParams: OFFSearchParams = {
      ...params,
      fields: params.fields ?? "code,product_name,brands,quantity,image_front_small_url,image_front_thumb_url,categories_tags,nutriscore_grade,nova_group,countries_tags",
      page_size: params.page_size ?? 24,
    };
    
    const url = buildSearchUrl(searchParams);
    
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        "Accept": "application/json",
      },
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      return { success: false, error: `API error: ${response.status}` };
    }
    
    const data: OFFSearchResponse = await response.json();
    
    return { success: true, data };
    
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (error instanceof Error) {
      if (error.name === "AbortError") {
        return { success: false, error: "Request timeout" };
      }
      return { success: false, error: error.message };
    }
    
    return { success: false, error: "Unknown error" };
  }
}

// ============================================
// TAXONOMY SUGGESTIONS API CLIENT
// ============================================

const SUGGEST_BASE = "https://world.openfoodfacts.org/cgi/suggest.pl";

/**
 * Get taxonomy suggestions for autocomplete
 * 
 * @param tagType - Type of taxonomy (categories, brands, etc.)
 * @param term - Search term prefix
 * @param limit - Max number of suggestions (default 10)
 * 
 * @example
 * // Get category suggestions starting with "bev"
 * const suggestions = await getTaxonomySuggestions("categories", "bev");
 * // Returns: ["beverages", "beverages-and-beverages-preparations", ...]
 */
export async function getTaxonomySuggestions(
  tagType: TaxonomyType,
  term: string,
  limit: number = 10
): Promise<{
  success: boolean;
  suggestions?: string[];
  error?: string;
}> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);
  
  try {
    const url = new URL(SUGGEST_BASE);
    url.searchParams.set("tagtype", tagType);
    url.searchParams.set("term", term);
    url.searchParams.set("limit", String(limit));
    
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        "Accept": "application/json",
      },
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      return { success: false, error: `API error: ${response.status}` };
    }
    
    // The suggest.pl endpoint returns a JSON array of strings
    const suggestions: string[] = await response.json();
    
    return { success: true, suggestions };
    
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (error instanceof Error) {
      if (error.name === "AbortError") {
        return { success: false, error: "Request timeout" };
      }
      return { success: false, error: error.message };
    }
    
    return { success: false, error: "Unknown error" };
  }
}

/**
 * Search products by category using OFF search API
 */
export async function searchByCategory(
  category: string,
  options?: {
    page?: number;
    page_size?: number;
    sort_by?: OFFSearchParams["sort_by"];
  }
): Promise<{
  success: boolean;
  data?: OFFSearchResponse;
  error?: string;
}> {
  return searchOFFProducts({
    categories_tags_en: category,
    ...options,
  });
}

/**
 * Search products by brand using OFF search API
 */
export async function searchByBrand(
  brand: string,
  options?: {
    page?: number;
    page_size?: number;
    sort_by?: OFFSearchParams["sort_by"];
  }
): Promise<{
  success: boolean;
  data?: OFFSearchResponse;
  error?: string;
}> {
  return searchOFFProducts({
    brands_tags: brand,
    ...options,
  });
}

/**
 * Search products with nutrition grade filter
 */
export async function searchByNutritionGrade(
  grade: "a" | "b" | "c" | "d" | "e",
  searchTerms?: string,
  options?: {
    page?: number;
    page_size?: number;
  }
): Promise<{
  success: boolean;
  data?: OFFSearchResponse;
  error?: string;
}> {
  return searchOFFProducts({
    search_terms: searchTerms,
    nutrition_grades_tags: grade,
    ...options,
  });
}
