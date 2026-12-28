/**
 * Finds a product by its barcode, or shop listings by name, in the public
 * databases. Asking them only works on a server.
 *
 * Open Food Facts keeps pet food, beauty and household goods on sister sites,
 * and `product_type=all` asks them all at once. UPCitemdb is a general list
 * that fills the gaps. For free it answers 6 requests a minute and 100 a day,
 * so it goes last and every answer should be saved (see `listingToSave`). Only
 * its facts are used: the photos belong to the shops.
 */

import { canonicalBrand } from "./brands";
import { normalizeBarcode, validateBarcode } from "./barcodeUtils";

const USER_AGENT = "OpenAisle - Web - Version 1.0 - https://openaisle.app";
const TIMEOUT_MS = 6000;

export interface ListedProduct {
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

export interface BarcodeLookup {
  found: boolean;
  source: string;
  /** Set when a database didn't answer, which isn't the same as "not listed". */
  error?: string;
  product?: ListedProduct;
  /** Its row in our own database, once it's kept. */
  productId?: string;
}

function fromOpenFacts(p: Record<string, unknown>): ListedProduct {
  const type = p.product_type;
  const productType = type === "beauty" || type === "petfood" ? type : type === "product" ? "products" : "food";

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
    name: (p.product_name as string) || (p.product_name_en as string),
    brand: canonicalBrand(p.brands as string | undefined),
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

/** Shop listings: "Hill s Science Diet Wet Cat Food, 5.5 Ounce (Pack of 12) (B002Z9HI6S)". */
export function cleanListing(item: { title?: string; brand?: string; category?: string }): Pick<
  ListedProduct,
  "name" | "brand" | "productType"
> | null {
  const text = (value = "") =>
    value
      .replace(/&#0?39;|&apos;|&rsquo;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&([a-z])(?:acute|grave|circ|uml|tilde|cedil);/gi, "$1")
      .replace(/&amp;/g, "&")
      .replace(/&\w+;/g, " ")
      .replace(/(\w) s\b/g, "$1's") // The apostrophe got lost.
      .replace(/\s+/g, " ")
      .trim();
  const brand = text(item.brand) || undefined;
  let name = text(item.title)
    // Selling points after the size: ".08 fl oz: Paraben-Free, Vegan".
    .replace(/(\d\s*(?:fl\.? ?oz|oz|ounces?|ct|count))\.?\s*:.*$/i, "$1")
    .replace(/\(\s*(?:pack|case|set) of \d+\s*\)|\(B0[A-Z0-9]{8}\)|,?\s*\b\d+[\s-]*(?:pack|pk|count case)\b/gi, "")
    // The listing may be for a case of them, so its size isn't trusted.
    .replace(/[\s,/-]*\.?\b\d+(?:\.\d+)?[\s-]*(?:fl\.? ?oz|oz|ounces?|lbs?|pounds?)\.?(?:\s+(?:bag|can|pouch|box|bottle|jar|tub))?[\s,]*$/i, "")
    .replace(/[\s,-]+$/, "")
    .trim();
  if (brand && name.toLowerCase().startsWith(`${brand.toLowerCase()} `)) name = name.slice(brand.length + 1).trim();
  if (!name) return null;
  const category = item.category ?? "";
  const productType = /pet suppl/i.test(category)
    ? "petfood"
    : /^food/i.test(category)
      ? "food"
      : /^health & beauty/i.test(category)
        ? "beauty"
        : "other";
  return { name, brand: canonicalBrand(brand), productType };
}

/** What our own database keeps of a listing. See convex/keepData.ts. */
export function listingToSave(product: ListedProduct, source: string, upc: string) {
  const { upc: _upc, imageUrls, ...rest } = product;
  return {
    ...rest,
    upc,
    imageUrl: imageUrls.front,
    imageUrlSmall: imageUrls.frontSmall,
    imageUrlOriginal: imageUrls.front,
    imageIngredientsUrl: imageUrls.ingredients,
    imageNutritionUrl: imageUrls.nutrition,
    source: source === "upcitemdb" ? ("upcitemdb" as const) : ("openfoodfacts" as const),
  };
}

/**
 * UPCitemdb said to slow down. Asking sooner only gets refused again. Searches
 * by name have their own, tighter limit, so they don't hold up barcodes.
 */
const pausedUntil = { lookup: 0, search: 0 };

async function getJson(url: string) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
  });
  if (response.status === 429 && url.includes("upcitemdb")) {
    pausedUntil[url.includes("/search?") ? "search" : "lookup"] = Date.now() + Math.min(3600, Number(response.headers.get("Retry-After")) || 60) * 1000;
  }
  // Both answer 404 for a barcode they don't have.
  if (!response.ok && response.status !== 404) throw new Error(`${new URL(url).host} answered ${response.status}`);
  return response.json();
}

/** Open Food Facts and its sister sites. Null when they don't list it; throws when they don't answer. */
export async function lookupOpenFacts(barcode: string): Promise<ListedProduct | null> {
  const data = await getJson(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json?product_type=all`);
  const named = data.status === 1 && (data.product?.product_name || data.product?.product_name_en);
  return named ? fromOpenFacts(data.product) : null;
}

export async function lookupBarcodeOnline(barcode: string): Promise<BarcodeLookup> {
  if (!/^\d{8,14}$/.test(barcode)) {
    return { found: false, source: "validation", error: "Invalid barcode format" };
  }
  let error: string | undefined;

  try {
    const product = await lookupOpenFacts(barcode);
    if (product) return { found: true, source: "openfoodfacts", product };
  } catch (err) {
    error = String(err);
  }

  try {
    // Our keys are padded to 13 digits; UPCitemdb lists the 12 printed ones.
    const upc = barcode.replace(/^0(?=\d{12}$)/, "");
    if (Date.now() < pausedUntil.lookup) throw new Error("api.upcitemdb.com is at its limit");
    const data = await getJson(`https://api.upcitemdb.com/prod/trial/lookup?upc=${upc}`);
    const listing = data.items?.[0] && cleanListing(data.items[0]);
    if (listing) {
      return {
        found: true,
        source: "upcitemdb",
        product: { ...listing, upc: barcode, imageUrls: {}, offLastModifiedT: Math.floor(Date.now() / 1000), isUSProduct: true },
      };
    }
  } catch (err) {
    error = String(err);
  }

  if (error) console.warn("[Barcode lookup]", barcode, error);
  return { found: false, source: "none", error: error && "A product database didn't answer" };
}

interface ShopListing {
  ean?: string;
  upc?: string;
  title?: string;
  brand?: string;
  category?: string;
  offers?: Array<{ domain?: string }>;
}

/** Anyone can sell here, often under a barcode number they made up. */
const MARKETPLACES = /(^|\.)(walmart|jet|rakuten|sears|kmart|newegg|neweggbusiness|ebay|amazon|unbeatablesale|pricefalls|massgenie)\./i;

/** The maker's own barcode for one of them, going by who sells it. */
export function isRealListing({ title = "", offers = [] }: ShopListing): boolean {
  if (/\b(?:pack|case|set|lot) of (?!1\b)\d|\(\s*\d+[\s-]*(?:pack|pk)\s*\)/i.test(title)) return false;
  return offers.some((o) => o.domain && !MARKETPLACES.test(o.domain));
}

/** Products by name, from UPCitemdb. Throws when it can't be asked. */
export async function searchListingsOnline(query: string) {
  if (Date.now() < pausedUntil.search) throw new Error("api.upcitemdb.com is at its limit");
  const params = new URLSearchParams({ s: query, match_mode: "0", type: "product" });
  const data = await getJson(`https://api.upcitemdb.com/prod/trial/search?${params}`);
  return ((data.items ?? []) as ShopListing[]).filter(isRealListing).flatMap(
    (item) => {
      const code = normalizeBarcode(item.ean || item.upc || "");
      const listing = cleanListing(item);
      if (!listing || !validateBarcode(code).checkDigitValid) return [];
      // The size tells two listings apart.
      const size = item.title!.match(/\d*\.?\d+\s*(?:fl\.? ?oz|oz|ounces?|lbs?|ct|count)\b/i)?.[0].trim();
      return [{ code, product_name: listing.name, brands: listing.brand, quantity: size, countries_tags: ["en:united-states"] }];
    },
  );
}
