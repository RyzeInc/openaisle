import { NextRequest, NextResponse } from "next/server";

/**
 * API Route: GET /api/products/[barcode]
 *
 * Server-side proxy for Open Food Facts API lookups.
 * This avoids CORS issues and allows us to set proper User-Agent.
 *
 * Flow:
 * 1. Client scans barcode
 * 2. Client calls this endpoint
 * 3. We check our Convex DB first (via client - this route is just for OFF)
 * 4. If not in our DB, this route fetches from all OFF databases in parallel
 * 5. Returns normalized product data with productType inferred
 * 
 * Queries all OFF databases (Food, Beauty, Pet Food, Products) in parallel
 * for maximum coverage, but filters to US products only.
 */

// All Open Food Facts databases - using WORLD endpoints for maximum coverage
// The US-specific endpoints (us.openfoodfacts.org) have much smaller datasets
const OFF_DATABASES = {
  food: "https://world.openfoodfacts.org/api/v2",       // World Open Food Facts
  beauty: "https://world.openbeautyfacts.org/api/v2",   // World Open Beauty Facts
  petfood: "https://world.openpetfoodfacts.org/api/v2", // World Open Pet Food Facts
  products: "https://world.openproductsfacts.org/api/v2", // World Open Products Facts
} as const;

type ProductType = keyof typeof OFF_DATABASES | "other";

const USER_AGENT = "OpenAisle - Web - Version 1.0 - https://openaisle.app - dylan@ryzenexus.com";
const TIMEOUT_MS = 5000; // 5 seconds for world endpoints

interface OFFApiResponse {
  code: string;
  status: 0 | 1;
  status_verbose: string;
  product?: {
    code: string;
    product_name?: string;
    product_name_en?: string;
    brands?: string;
    brands_tags?: string[];
    quantity?: string;
    serving_size?: string;
    categories?: string;
    categories_tags?: string[];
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
      ingredients?: { display?: { en?: string } };
      nutrition?: { display?: { en?: string } };
    };
    nutriments?: Record<string, number | undefined>;
    nutriscore_grade?: string;
    nutriscore_score?: number;
    nova_group?: number;
    countries?: string;
    countries_tags?: string[];
    ingredients_text?: string;
    ingredients_text_en?: string;
    allergens_tags?: string[];
    traces_tags?: string[];
    last_modified_t?: number;
    created_t?: number;
    completeness?: number;
  };
}

function isUSProduct(countriesTags?: string[], countries?: string): boolean {
  const tags = countriesTags ?? [];
  const countryStr = (countries ?? "").toLowerCase();

  return (
    tags.some(
      (tag) =>
        tag === "en:united-states" ||
        tag === "en:us" ||
        tag.includes("united-states")
    ) ||
    countryStr.includes("united states") ||
    countryStr.includes("usa") ||
    countryStr.includes("u.s.")
  );
}

/**
 * Fetch from a single OFF database
 */
async function fetchFromDatabase(
  baseUrl: string,
  barcode: string,
  productType: ProductType,
  signal: AbortSignal
): Promise<{ productType: ProductType; data: OFFApiResponse | null }> {
  const url = `${baseUrl}/product/${barcode}.json`;
  try {
    console.log(`[OFF API] Fetching from ${productType}: ${url}`);
    
    const response = await fetch(url, {
      method: "GET",
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "application/json",
      },
      signal,
    });

    console.log(`[OFF API] ${productType} response status: ${response.status}`);

    if (!response.ok) {
      console.log(`[OFF API] ${productType} HTTP error: ${response.status}`);
      return { productType, data: null };
    }

    const data: OFFApiResponse = await response.json();
    
    console.log(`[OFF API] ${productType} API status: ${data.status}, has product: ${!!data.product}`);
    
    if (data.status !== 1 || !data.product) {
      return { productType, data: null };
    }

    console.log(`[OFF API] ${productType} FOUND product: ${data.product.product_name || data.product.code}`);
    return { productType, data };
  } catch (err) {
    console.error(`[OFF API] ${productType} fetch error:`, err);
    return { productType, data: null };
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ barcode: string }> }
) {
  const { barcode } = await params;

  // Validate barcode format
  const cleaned = barcode.replace(/\s/g, "");
  if (!/^\d+$/.test(cleaned)) {
    return NextResponse.json(
      { error: "Invalid barcode format", found: false },
      { status: 400 }
    );
  }

  const validLengths = [6, 7, 8, 12, 13, 14];
  if (!validLengths.includes(cleaned.length)) {
    return NextResponse.json(
      { error: "Invalid barcode length", found: false },
      { status: 400 }
    );
  }

  // Fetch from all OFF databases in parallel for speed
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    // Launch all requests in parallel
    const requests = Object.entries(OFF_DATABASES).map(([type, baseUrl]) =>
      fetchFromDatabase(baseUrl, cleaned, type as ProductType, controller.signal)
    );

    // Wait for all to complete (or fail)
    const results = await Promise.all(requests);
    
    clearTimeout(timeoutId);

    // Find the first successful result (prioritize: food > beauty > petfood > products)
    const priority: ProductType[] = ["food", "beauty", "petfood", "products"];
    let bestResult: { productType: ProductType; data: OFFApiResponse } | null = null;

    for (const type of priority) {
      const result = results.find(r => r.productType === type && r.data !== null);
      if (result && result.data) {
        bestResult = result as { productType: ProductType; data: OFFApiResponse };
        break;
      }
    }

    if (!bestResult) {
      return NextResponse.json({ found: false, source: "openfoodfacts" });
    }

    const { productType, data } = bestResult;
    const product = data.product!;

    // Check if it's a US product (using US-specific endpoints already filters this)
    const isUS = isUSProduct(product.countries_tags, product.countries);

    // Get the best available name
    const name =
      product.product_name_en || product.product_name || `Product ${product.code}`;

    // Get brand (first one if multiple)
    const brand = product.brands?.split(",")[0]?.trim();

    // Get images - prefer English versions
    const selectedImages = product.selected_images;
    const imageUrls = {
      front:
        selectedImages?.front?.display?.en ||
        product.image_front_url ||
        product.image_url ||
        null,
      frontSmall:
        selectedImages?.front?.small?.en ||
        product.image_front_small_url ||
        null,
      frontThumb:
        selectedImages?.front?.thumb?.en ||
        product.image_front_thumb_url ||
        null,
      ingredients:
        selectedImages?.ingredients?.display?.en ||
        product.image_ingredients_url ||
        null,
      nutrition:
        selectedImages?.nutrition?.display?.en ||
        product.image_nutrition_url ||
        null,
    };

    // Normalize nutrition data
    const nutriments = product.nutriments;
    const nutrition = nutriments
      ? {
          calories100g: nutriments.energy_kcal_100g ?? nutriments["energy-kcal_100g"],
          caloriesServing: nutriments.energy_kcal_serving ?? nutriments["energy-kcal_serving"],
          fat100g: nutriments.fat_100g,
          fatServing: nutriments.fat_serving,
          saturatedFat100g: nutriments.saturated_fat_100g ?? nutriments["saturated-fat_100g"],
          saturatedFatServing: nutriments.saturated_fat_serving ?? nutriments["saturated-fat_serving"],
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
        }
      : null;

    // Categories - clean up the tags
    const categories = product.categories_tags?.map((tag) =>
      tag.replace(/^en:/, "").replace(/-/g, " ")
    );

    // Allergens - clean up
    const allergens = product.allergens_tags?.map((tag) =>
      tag.replace(/^en:/, "").replace(/-/g, " ")
    );

    const traces = product.traces_tags?.map((tag) =>
      tag.replace(/^en:/, "").replace(/-/g, " ")
    );

    // Build normalized response with productType from the source database
    const normalizedProduct = {
      upc: product.code,
      name,
      brand,
      sizeText: product.quantity || null,
      servingSize: product.serving_size || null,
      productType, // food, beauty, petfood, or products
      categories: categories || [],
      imageUrls,
      nutrition,
      nutriscoreGrade: product.nutriscore_grade || null,
      nutriscoreScore: product.nutriscore_score ?? null,
      novaGroup: product.nova_group ?? null,
      ingredientsText: product.ingredients_text_en || product.ingredients_text || null,
      allergens: allergens || [],
      traces: traces || [],
      offLastModifiedT: product.last_modified_t
        ? product.last_modified_t * 1000
        : Date.now(),
      offCreatedT: product.created_t ? product.created_t * 1000 : null,
      offCompleteness: product.completeness ?? null,
      isUSProduct: isUS,
    };

    return NextResponse.json({
      found: true,
      source: "openfoodfacts",
      product: normalizedProduct,
    });
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error && error.name === "AbortError") {
      return NextResponse.json(
        { error: "Request timeout", found: false },
        { status: 504 }
      );
    }

    console.error("OFF API fetch error:", error);
    return NextResponse.json(
      { error: "Failed to fetch from Open Food Facts", found: false },
      { status: 502 }
    );
  }
}
