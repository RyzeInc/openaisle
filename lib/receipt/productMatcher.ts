// lib/receipt/productMatcher.ts

/**
 * Product Matcher for Receipt Items
 *
 * Resolution ladder — cheapest and most accurate first:
 *
 *   1. UPC printed on the receipt line          → exact, free
 *   2. Learned shorthand memory (our own DB)    → instant, free, improves with use
 *   3. Open Food Facts search                   → network, generic
 *   4. Unmatched → user picks, and we LEARN it  → feeds step 2 forever
 *
 * Step 2 is the difference between a system that stays the same forever and
 * one that gets better every time somebody scans a receipt. The memory is
 * keyed by `normalizeShorthand()` (see shorthandNormalizer.ts), so "GRN BELL
 * PEPR" and "GREEN BELL PEPPER" collapse to the same key.
 */

import { validateBarcode } from "@/lib/barcodeUtils";
import type {
  ReceiptItem,
  MatchedProduct,
  ProductSearchResult,
  ConfidenceLevel,
  MatchMethod,
} from "./types";
import { normalizeShorthand, shorthandSimilarity } from "./shorthandNormalizer";

// Open Food Facts API
const OFF_SEARCH_URL = "https://world.openfoodfacts.org/cgi/search.pl";
const OFF_PRODUCT_URL = "https://world.openfoodfacts.org/api/v2/product";

interface OFFProduct {
  code: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string;
  quantity?: string;
  image_url?: string;
  image_small_url?: string;
  categories_tags?: string[];
}

interface OFFSearchResponse {
  count: number;
  page: number;
  page_size: number;
  products: OFFProduct[];
}

/**
 * A learned-memory hit, as returned by convex `shorthandMemory.lookup`.
 */
export interface MemoryHit {
  upc: string;
  displayName?: string;
  confidenceScore: number;
  confidenceLevel: ConfidenceLevel;
  confirmCount: number;
  scope: "chain" | "global";
}

/**
 * Injectable memory provider so this module stays framework-free and unit
 * testable. The caller wires it to Convex (see `createConvexMemoryProvider`
 * in lib/receipt/memoryProvider.ts).
 */
export interface ShorthandMemoryProvider {
  /** Resolve many normalized keys at once. Returns key → hit. */
  lookupBatch(normalized: string[]): Promise<Record<string, MemoryHit>>;
  /** Persist a confirmed mapping so future scans hit instantly. */
  recordConfirmation(params: {
    normalized: string;
    rawText: string;
    upc: string;
    displayName?: string;
    source?: string;
  }): Promise<void>;
  /** Weaken a mapping the user rejected. */
  recordRejection?(params: { normalized: string; rejectedUpc?: string }): Promise<void>;
}

/**
 * Search Open Food Facts for products matching a query
 */
async function searchOFF(
  query: string,
  limit: number = 5
): Promise<OFFProduct[]> {
  const url = new URL(OFF_SEARCH_URL);
  url.searchParams.set("search_terms", query);
  url.searchParams.set("search_simple", "1");
  url.searchParams.set("action", "process");
  url.searchParams.set("json", "1");
  url.searchParams.set("page_size", limit.toString());
  url.searchParams.set("fields", "code,product_name,product_name_en,brands,quantity,image_url,image_small_url,categories_tags");

  try {
    const response = await fetch(url.toString());
    if (!response.ok) {
      console.error("[ProductMatcher] OFF search failed:", response.status);
      return [];
    }

    const data: OFFSearchResponse = await response.json();
    return data.products || [];
  } catch (error) {
    console.error("[ProductMatcher] OFF search error:", error);
    return [];
  }
}

/**
 * Get a single product by UPC from OFF
 */
async function getProductByUPC(upc: string): Promise<OFFProduct | null> {
  const url = `${OFF_PRODUCT_URL}/${upc}.json`;

  try {
    const response = await fetch(url);
    if (!response.ok) return null;

    const data = await response.json();
    if (data.status === 0) return null;

    return data.product;
  } catch {
    return null;
  }
}

/**
 * Calculate match score between product name and search query.
 *
 * Uses the shorthand normalizer on BOTH sides so an abbreviated receipt line
 * is compared against an expanded product name on equal footing.
 */
function calculateMatchScore(productName: string, query: string): number {
  const normalizedProduct = productName.toLowerCase().trim();
  const normalizedQuery = query.toLowerCase().trim();

  // Exact match
  if (normalizedProduct === normalizedQuery) return 1.0;

  // Contains check
  if (normalizedProduct.includes(normalizedQuery) || normalizedQuery.includes(normalizedProduct)) {
    return 0.8;
  }

  // Normalized token similarity — handles abbreviation expansion
  const simScore = shorthandSimilarity(
    normalizeShorthand(productName),
    normalizeShorthand(query)
  );
  if (simScore >= 0.75) return Math.min(0.9, 0.6 + simScore * 0.35);

  // Word overlap scoring
  const productWords = new Set(normalizedProduct.split(/\s+/));
  const queryWords = normalizedQuery.split(/\s+/);

  let matchedWords = 0;
  for (const word of queryWords) {
    if (word.length < 2) continue;
    for (const productWord of productWords) {
      if (productWord.includes(word) || word.includes(productWord)) {
        matchedWords++;
        break;
      }
    }
  }

  const overlapRatio = matchedWords / Math.max(queryWords.length, 1);
  return Math.max(simScore, Math.min(overlapRatio * 0.7 + 0.1, 0.7)); // Max 0.7 for partial matches
}

/**
 * Convert OFF product to our ProductSearchResult format
 */
function offProductToSearchResult(
  product: OFFProduct,
  query: string
): ProductSearchResult {
  const name = product.product_name_en || product.product_name || "Unknown Product";
  const score = calculateMatchScore(name, query);

  return {
    upc: product.code,
    name,
    brand: product.brands?.split(",")[0]?.trim(),
    sizeText: product.quantity,
    imageUrl: product.image_small_url || product.image_url,
    categories: product.categories_tags?.slice(0, 5),
    matchScore: score,
    matchReason: score >= 0.8 ? "Strong name match" : score >= 0.5 ? "Partial name match" : "Weak match",
  };
}

/**
 * Search for products matching a receipt item.
 *
 * Uses the normalizer's expanded search query when no explicit query is
 * supplied — "GV SHRD MZZRLLA 8Z" becomes "great value shredded mozzarella
 * 8 oz", which OFF can actually find.
 */
export async function searchProductsForItem(
  productName: string,
  searchQuery?: string
): Promise<ProductSearchResult[]> {
  const normalized = normalizeShorthand(productName);
  // Prefer explicit query, then our expanded query, then the raw name
  const query = searchQuery || normalized.searchQuery || productName;

  const offProducts = await searchOFF(query, 10);

  // Convert and sort by match score
  const results = offProducts
    .map(p => offProductToSearchResult(p, productName))
    .sort((a, b) => b.matchScore - a.matchScore);

  return results;
}

/**
 * Match a single receipt item to the best product.
 *
 * @param memory  Optional learned-memory provider. When supplied, a memory hit
 *                short-circuits the network entirely.
 */
export async function matchReceiptItem(
  item: ReceiptItem,
  searchQuery?: string,
  memory?: ShorthandMemoryProvider
): Promise<{
  matchedProduct: MatchedProduct | null;
  matchConfidence: ConfidenceLevel;
  matchMethod: MatchMethod;
  alternativeMatches: ProductSearchResult[];
}> {
  // ---- 1. UPC printed directly on the receipt line ----
  // It names the exact product, so it beats any search by name. Some chains
  // print the number without its check digit; those only count if they turn
  // out to be a known product.
  const printedUpc = item.matchedProduct?.upc ?? item.rawText.match(/\d{12,13}/)?.[0];
  if (printedUpc) {
    const product = await getProductByUPC(printedUpc);
    if (product) {
      return {
        matchedProduct: {
          upc: product.code,
          name: product.product_name_en || product.product_name || "Unknown",
          brand: product.brands?.split(",")[0]?.trim(),
          sizeText: product.quantity,
          imageUrl: product.image_small_url || product.image_url,
          categories: product.categories_tags?.slice(0, 5),
        },
        matchConfidence: "high",
        matchMethod: "upc_receipt",
        alternativeMatches: [],
      };
    }
    const { isValid, checkDigitValid, normalized } = validateBarcode(printedUpc);
    // A leading 2 or 4 is a code the store made up, reused by other stores.
    const madeByStore = /^0?[24]/.test(normalized) || /^0{8}/.test(normalized);
    if (isValid && checkDigitValid && !madeByStore) {
      return {
        matchedProduct: { upc: normalized, name: item.productName },
        matchConfidence: "high",
        matchMethod: "upc_receipt",
        alternativeMatches: [],
      };
    }
  }

  // ---- 2. Learned memory (instant, free, improves with use) ----
  if (memory) {
    const normalized = normalizeShorthand(item.rawText || item.productName);
    if (!normalized.isEmpty) {
      try {
        const hits = await memory.lookupBatch([normalized.normalized]);
        const hit = hits[normalized.normalized];
        if (hit && hit.confidenceLevel !== "low") {
          return {
            matchedProduct: {
              upc: hit.upc,
              name: hit.displayName || item.productName,
            },
            matchConfidence: hit.confidenceLevel,
            matchMethod: "historical",
            alternativeMatches: [],
          };
        }
      } catch (err) {
        // Memory is an optimization — never let it break matching
        console.warn("[ProductMatcher] memory lookup failed, falling through:", err);
      }
    }
  }

  // ---- 3. Open Food Facts search ----
  const searchResults = await searchProductsForItem(item.productName, searchQuery);

  if (searchResults.length === 0) {
    return {
      matchedProduct: null,
      matchConfidence: "low",
      matchMethod: "unmatched",
      alternativeMatches: [],
    };
  }

  const bestMatch = searchResults[0];

  // Determine confidence based on match score
  let confidence: ConfidenceLevel;
  let method: MatchMethod;

  if (bestMatch.matchScore >= 0.85) {
    confidence = "high";
    method = "exact_name";
  } else if (bestMatch.matchScore >= 0.6) {
    confidence = "medium";
    method = "fuzzy_name";
  } else {
    confidence = "low";
    method = "llm_semantic";
  }

  return {
    matchedProduct: {
      upc: bestMatch.upc,
      name: bestMatch.name,
      brand: bestMatch.brand,
      sizeText: bestMatch.sizeText,
      imageUrl: bestMatch.imageUrl,
      categories: bestMatch.categories,
    },
    matchConfidence: confidence,
    matchMethod: method,
    alternativeMatches: searchResults.slice(1, 5),
  };
}

/**
 * Match all items in a parsed receipt.
 *
 * Performance: resolves the ENTIRE receipt against learned memory in a single
 * batch query first, then only network-searches the leftovers. On a store the
 * user shops regularly this collapses a 40-item receipt from ~40 sequential
 * OFF calls (8s+ of pure throttling) to one DB round trip.
 */
export async function matchAllReceiptItems(
  items: ReceiptItem[],
  onProgress?: (current: number, total: number) => void,
  memory?: ShorthandMemoryProvider
): Promise<ReceiptItem[]> {
  const results: ReceiptItem[] = [];

  const isProductLine = (item: ReceiptItem) =>
    !(item.flags.isTaxLine || item.flags.isSubtotal || item.flags.isTotal || item.flags.isPaymentLine);

  // ---- Batch memory pass ----
  let memoryHits: Record<string, MemoryHit> = {};
  const normalizedByItemId = new Map<string, string>();

  if (memory) {
    const keys: string[] = [];
    for (const item of items) {
      if (!isProductLine(item)) continue;
      const norm = normalizeShorthand(item.rawText || item.productName);
      if (norm.isEmpty) continue;
      normalizedByItemId.set(item.id, norm.normalized);
      keys.push(norm.normalized);
    }
    if (keys.length > 0) {
      try {
        memoryHits = await memory.lookupBatch(keys);
      } catch (err) {
        console.warn("[ProductMatcher] batch memory lookup failed:", err);
      }
    }
  }

  let processed = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    processed++;
    onProgress?.(processed, items.length);

    // Skip items flagged as non-products
    if (!isProductLine(item)) {
      results.push(item);
      continue;
    }

    // ---- Fast path: learned memory ----
    const normKey = normalizedByItemId.get(item.id);
    const hit = normKey ? memoryHits[normKey] : undefined;
    if (hit && hit.confidenceLevel !== "low") {
      results.push({
        ...item,
        matchedProduct: { upc: hit.upc, name: hit.displayName || item.productName },
        matchConfidence: hit.confidenceLevel,
        matchMethod: "historical",
        flags: { ...item.flags, needsReview: hit.confidenceLevel !== "high" },
      });
      continue;
    }

    // ---- Slow path: network search ----
    try {
      const matchResult = await matchReceiptItem(item, undefined, undefined);

      results.push({
        ...item,
        matchedProduct: matchResult.matchedProduct,
        matchConfidence: matchResult.matchConfidence,
        matchMethod: matchResult.matchMethod,
        flags: {
          ...item.flags,
          needsReview: matchResult.matchConfidence === "low",
        },
      });

      // Small delay to avoid rate limiting (only on the network path)
      await new Promise(resolve => setTimeout(resolve, 200));
    } catch (error) {
      console.error(`[ProductMatcher] Error matching item ${i}:`, error);
      results.push(item);
    }
  }

  return results;
}

/**
 * Teach the system: persist a confirmed line → product mapping.
 *
 * Call this whenever the user accepts or corrects a match. Every call makes
 * the next identical scan instant and free.
 */
export async function learnFromConfirmation(
  memory: ShorthandMemoryProvider,
  params: {
    rawText: string;
    upc: string;
    displayName?: string;
    /** Set when the user replaced a suggestion we made. */
    replacedUpc?: string;
  }
): Promise<void> {
  const normalized = normalizeShorthand(params.rawText);
  if (normalized.isEmpty || !params.upc) return;

  if (params.replacedUpc && params.replacedUpc !== params.upc && memory.recordRejection) {
    try {
      await memory.recordRejection({
        normalized: normalized.normalized,
        rejectedUpc: params.replacedUpc,
      });
    } catch (err) {
      console.warn("[ProductMatcher] recordRejection failed:", err);
    }
  }

  try {
    await memory.recordConfirmation({
      normalized: normalized.normalized,
      rawText: params.rawText,
      upc: params.upc,
      displayName: params.displayName,
      source: params.replacedUpc ? "user_corrected" : "user_confirmed",
    });
  } catch (err) {
    console.warn("[ProductMatcher] recordConfirmation failed:", err);
  }
}

/**
 * Get previously-confirmed matches for a set of receipt lines at a store.
 *
 * Previously a TODO stub. Now backed by the learned shorthand memory — this
 * is the "match against our own database" half of the pipeline.
 *
 * @returns Map of rawText → MatchedProduct for every line we already know.
 */
export async function getHistoricalMatches(
  memory: ShorthandMemoryProvider,
  productNames: string[]
): Promise<Map<string, MatchedProduct>> {
  const out = new Map<string, MatchedProduct>();
  if (!memory || productNames.length === 0) return out;

  // Build normalized keys, remembering which raw strings map to each
  const rawByKey = new Map<string, string[]>();
  for (const raw of productNames) {
    const norm = normalizeShorthand(raw);
    if (norm.isEmpty) continue;
    const list = rawByKey.get(norm.normalized) ?? [];
    list.push(raw);
    rawByKey.set(norm.normalized, list);
  }

  if (rawByKey.size === 0) return out;

  try {
    const hits = await memory.lookupBatch(Array.from(rawByKey.keys()));
    for (const [key, hit] of Object.entries(hits)) {
      if (!hit || hit.confidenceLevel === "low") continue;
      for (const raw of rawByKey.get(key) ?? []) {
        out.set(raw, { upc: hit.upc, name: hit.displayName || raw });
      }
    }
  } catch (err) {
    console.warn("[ProductMatcher] getHistoricalMatches failed:", err);
  }

  return out;
}
