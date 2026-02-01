import { NextResponse } from 'next/server';

/**
 * Response format expected by useProductLookup hook
 */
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

interface TransformedResponse {
  found: boolean;
  source: string;
  error?: string;
  product?: TransformedProduct;
}

/**
 * Transform raw OFF API response to our expected format
 */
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

  // Extract categories
  const categoriesHierarchy = (p.categories_hierarchy as string[] | undefined) ?? [];
  const categories = categoriesHierarchy.map((c: string) => c.replace(/^en:/, ""));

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

/**
 * Server-side proxy for Open Food Facts API lookups.
 * Queries multiple OFF databases in parallel for maximum coverage.
 * Falls back gracefully if product is not found.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ barcode: string }> }
) {
  const { barcode } = await params;
  
  console.log(`[OFF API] Looking up barcode: ${barcode}`);
  
  // Validate barcode format
  if (!/^\d{8,14}$/.test(barcode)) {
    console.log(`[OFF API] Invalid barcode format: ${barcode}`);
    return NextResponse.json(
      { found: false, source: "validation", error: 'Invalid barcode format' } as TransformedResponse,
      { status: 400 }
    );
  }
  
  // Query multiple OFF databases in parallel for maximum coverage
  // Using world endpoint as primary (most comprehensive)
  const databases = [
    'world',           // Global database (most comprehensive)
    'world-obf',       // Open Beauty Facts (cosmetics)
    'world-opf',       // Open Pet Food Facts
    'world-opff',      // Open Products Facts (non-food)
  ];
  
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000); // 5s timeout for world endpoints
  
  try {
    const fetches = databases.map(async (db) => {
      const url = `https://${db === 'world' ? 'world' : db}.openfoodfacts.org/api/v2/product/${barcode}.json`;
      console.log(`[OFF API] Fetching from ${db}: ${url}`);
      
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          headers: {
            'User-Agent': 'OpenAisle/1.0 (contact@openaisle.app)',
          },
        });
        
        if (!response.ok) {
          console.log(`[OFF API] ${db} returned status ${response.status}`);
          return null;
        }
        
        const data = await response.json();
        console.log(`[OFF API] ${db} returned status: ${data.status}, product: ${data.product?.product_name || 'N/A'}`);
        
        if (data.status === 1 && data.product) {
          return { db, product: data.product };
        }
        return null;
      } catch (err) {
        console.log(`[OFF API] Error fetching from ${db}:`, err);
        return null;
      }
    });
    
    // Race all fetches - return first successful result
    const results = await Promise.all(fetches);
    const found = results.find((r) => r !== null);
    
    clearTimeout(timeout);
    
    if (found) {
      console.log(`[OFF API] Found product: ${found.product.product_name} from ${found.db}`);
      const transformed = transformOFFProduct(found.product, found.db);
      const response: TransformedResponse = {
        found: true,
        source: found.db,
        product: transformed,
      };
      return NextResponse.json(response);
    }
    
    console.log(`[OFF API] Product not found in any database`);
    const response: TransformedResponse = {
      found: false,
      source: "openfoodfacts",
    };
    return NextResponse.json(response, { status: 404 });
  } catch (error) {
    clearTimeout(timeout);
    console.error('[OFF API] Error fetching from OFF:', error);
    const errorResponse: TransformedResponse = {
      found: false,
      source: "error",
      error: 'Failed to fetch product data',
    };
    return NextResponse.json(errorResponse, { status: 500 });
  }
}
