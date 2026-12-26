// lib/receipt/productMatcher.ts

/**
 * Product Matcher for Receipt Items
 *
 * Resolution ladder — cheapest and most accurate first:
 *
 *   1. UPC printed on the receipt line          → exact, free. If no database
 *      lists it, the name is only a guess and the shopper is asked to check it
 *   2. Learned shorthand memory (our own DB)    → instant, free, improves with use
 *   3. Open Food Facts search                   → network, generic
 *   4. Unmatched → user picks, and we LEARN it  → feeds step 2 forever
 *
 * How a search result is judged (brand, store, name) is in matchScore.ts.
 *
 * Step 2 is the difference between a system that stays the same forever and
 * one that gets better every time somebody scans a receipt. The memory is
 * keyed by `normalizeShorthand()` (see shorthandNormalizer.ts), so "GRN BELL
 * PEPR" and "GREEN BELL PEPPER" collapse to the same key.
 */

import { normalizeBarcode, validateBarcode } from "@/lib/barcodeUtils";
import type {
  ReceiptItem,
  MatchedProduct,
  ProductSearchResult,
  ConfidenceLevel,
  MatchMethod,
} from "./types";
import { normalizeShorthand } from "./shorthandNormalizer";
import {
  brandAgrees,
  brandKeywords,
  isOtherStoresBrand,
  scoreProduct,
  scoreToLevel,
} from "./matchScore";

// Open Food Facts. The newer search service answers a whole receipt's worth of
// searches; the older one ranks loosely worded searches better but turns people
// away after a few a minute, so it's only a backup.
const SEARCH_URL = "https://search.openfoodfacts.org/search";
const BACKUP_SEARCH_URL = "https://world.openfoodfacts.org/cgi/search.pl";
const BACKUP_SEARCH_GAP_MS = 7000;
const PRODUCT_FIELDS =
  "code,product_name,product_name_en,brands,quantity,image_url,image_small_url,image_front_small_url,categories_tags,countries_tags";
const REQUEST_TIMEOUT_MS = 8000;

/** The product database couldn't be reached. Not the same as finding nothing. */
export class ProductSearchError extends Error {}

interface OFFProduct {
  code: string;
  product_name?: string;
  product_name_en?: string;
  brands?: string | string[];
  quantity?: string;
  image_url?: string;
  image_small_url?: string;
  image_front_small_url?: string;
  categories_tags?: string[];
  countries_tags?: string[];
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

async function getJson(url: string): Promise<any> {
  const response = await fetch(url, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
  if (!response.ok) throw new ProductSearchError(`Product database answered ${response.status}`);
  return response.json();
}

/**
 * Every word has to appear in the product's name, so wording matters. It
 * doesn't look at the brand field, so enough come back to find the brand here.
 */
async function searchOFF(query: string): Promise<OFFProduct[]> {
  const params = new URLSearchParams({ q: query, page_size: "100", langs: "en", fields: PRODUCT_FIELDS });
  const url = `${SEARCH_URL}?${params}`;
  try {
    return (await getJson(url)).hits ?? [];
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 600));
    try {
      return (await getJson(url)).hits ?? [];
    } catch (err) {
      throw err instanceof ProductSearchError ? err : new ProductSearchError(String(err));
    }
  }
}

let lastBackupSearch = 0;

/** Null when it isn't worth asking yet, or it didn't answer. */
async function searchBackup(query: string): Promise<OFFProduct[] | null> {
  if (Date.now() - lastBackupSearch < BACKUP_SEARCH_GAP_MS) return null;
  lastBackupSearch = Date.now();
  const params = new URLSearchParams({
    search_terms: query,
    search_simple: "1",
    action: "process",
    json: "1",
    page_size: "20",
    fields: PRODUCT_FIELDS,
  });
  try {
    return (await getJson(`${BACKUP_SEARCH_URL}?${params}`)).products ?? [];
  } catch {
    return null;
  }
}

/** Asks our own database, then every public one. Null when nobody lists it. */
async function findByBarcode(upc: string): Promise<MatchedProduct | null> {
  let response: Response;
  try {
    // Longer than the search: several databases may be asked in turn.
    response = await fetch(`/api/products/${upc}`, { signal: AbortSignal.timeout(15_000) });
  } catch (err) {
    throw new ProductSearchError(String(err));
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new ProductSearchError(`Barcode lookup answered ${response.status}`);
  const { found, product, named } = await response.json();
  return found ? { ...product, nameFrom: named === "shopper" ? "shopper" : undefined } : null;
}

type BarcodeAnswer = { product: MatchedProduct | null; failed?: boolean };
type AskBarcode = (upc: string) => Promise<BarcodeAnswer>;

/** Asks once per barcode, however many lines share it. The last database is limited. */
function barcodeAsker(): AskBarcode {
  const asked = new Map<string, Promise<BarcodeAnswer>>();
  return (upc) => {
    const key = normalizeBarcode(upc);
    const before = asked.get(key);
    if (before) return before;
    const answer = findByBarcode(upc).then(
      (product) => ({ product }),
      () => ({ product: null, failed: true }),
    );
    asked.set(key, answer);
    return answer;
  };
}

/** Search results list brands as tags: "xx:trader-joe-s" is "Trader Joe's". */
function readBrand(brands: OFFProduct["brands"]): string | undefined {
  const first = (Array.isArray(brands) ? brands[0] : brands?.split(",")[0])?.trim();
  if (!first || /^(\w\w:)?n\/?a$/i.test(first)) return undefined;
  if (!/^\w\w:/.test(first)) return first;
  const name = first.slice(3).trim();
  if (/[A-Z ]/.test(name)) return name;
  return name
    .replace(/-s(?=-|$)/g, "'s")
    .replace(/-/g, " ")
    .replace(/(^| )[a-z]/g, (c) => c.toUpperCase());
}

function toMatchedProduct(product: OFFProduct): MatchedProduct {
  return {
    upc: product.code,
    name: product.product_name_en || product.product_name || "Unknown Product",
    brand: readBrand(product.brands),
    sizeText: product.quantity || undefined,
    imageUrl: product.image_front_small_url || product.image_small_url || product.image_url,
    categories: product.categories_tags?.slice(0, 5),
  };
}

/** Printed by the store's own scale. It holds the weight or price, not a product. */
export function isScaleLabel(barcode: string): boolean {
  return (barcode.length === 12 && barcode[0] === "2") || (barcode.length === 13 && /^(02|2)/.test(barcode));
}

/** A leading 2 or 4 is a code the store made up, reused by other stores. */
function isStoreMadeCode(upc: string): boolean {
  return /^0?[24]/.test(upc) || /^0{8}/.test(upc);
}

export interface ProductSearchContext {
  /** Brand on the receipt, spelled out. */
  brand?: string | null;
  /** Where it was bought. Rules out other chains' own brands. */
  storeName?: string | null;
}

function rank(
  products: OFFProduct[],
  line: { productName: string; brand?: string | null },
  storeName?: string | null,
): ProductSearchResult[] {
  const seen = new Set<string>();
  return products
    .filter((p) => p.code && (p.product_name_en || p.product_name) && !seen.has(p.code) && seen.add(p.code))
    .map((p) => {
      const product = toMatchedProduct(p);
      const countries = p.countries_tags ?? [];
      const abroad = countries.length > 0 && !countries.includes("en:united-states");
      let matchScore = Math.max(0, scoreProduct(line, product) - (abroad ? 0.25 : 0));
      // Fine to suggest, not to assume: the same code is another item elsewhere.
      if (p.code.length > 8 && isStoreMadeCode(p.code)) matchScore = Math.min(matchScore, 0.75);
      return {
        ...product,
        matchScore,
        matchReason: matchScore >= 0.8 ? "Strong match" : matchScore >= 0.65 ? "Partial match" : "Weak match",
      };
    })
    .filter((p) => !isOtherStoresBrand(p, storeName))
    // Equal otherwise, one with a picture is easier to recognize.
    .sort((a, b) => b.matchScore - a.matchScore || Number(!!b.imageUrl) - Number(!!a.imageUrl));
}

/** Wordings to try, most exact first. */
export function searchPhrases(line: { productName: string; brand?: string | null; searchQuery?: string }): string[] {
  const brand = brandKeywords(line.brand).join(" ");
  const words = line.productName
    .toLowerCase()
    .replace(/\d+(\.\d+)?\s*(oz|lb|lbs|g|kg|ml|l|ct|pk)\b/g, " ")
    .replace(/[^a-z0-9' ]+/g, " ")
    .split(/\s+/)
    .filter((w) => w && w !== brand && !/^(bunch|bag|dozen|pack|the|and|with|of)$/.test(w));
  const phrases = [
    `${brand} ${words.join(" ")}`,
    brand && words.join(" "),
    line.searchQuery ?? "",
    brand && `${brand} ${words.slice(-2).join(" ")}`,
    brand && `${brand} ${words.slice(-1).join(" ")}`,
    words.slice(-2).join(" "),
  ];
  return [...new Set(phrases.map((p) => p.trim()).filter(Boolean))];
}

/** Try each wording until something fits well. Throws if nothing could be reached. */
async function findProducts(
  line: { productName: string; brand?: string | null; searchQuery?: string },
  storeName?: string | null,
): Promise<ProductSearchResult[]> {
  const found: OFFProduct[] = [];
  const best = () => rank(found, line, storeName)[0]?.matchScore ?? 0;
  // Without a brand nothing scores "high", so a decent fit is as good as it gets.
  const goodEnough = line.brand ? 0.9 : 0.7;
  let answered = false;
  let failure: unknown;

  for (const phrase of searchPhrases(line)) {
    try {
      found.push(...(await searchOFF(phrase)));
      answered = true;
    } catch (err) {
      failure = err;
      break;
    }
    if (best() >= goodEnough) return rank(found, line, storeName);
  }

  if (line.brand || !answered) {
    const more = await searchBackup(`${line.brand ?? ""} ${line.productName}`.trim());
    if (more) {
      found.push(...more);
      answered = true;
    }
  }
  if (!answered) throw failure;
  return rank(found, line, storeName);
}

/**
 * Search for a product by name, or by the number under its barcode.
 *
 * Throws `ProductSearchError` when the database can't be reached.
 */
export async function searchProductsForItem(
  query: string,
  { brand, storeName }: ProductSearchContext = {},
): Promise<ProductSearchResult[]> {
  const digits = query.replace(/[\s-]/g, "");
  if (/^\d{8,14}$/.test(digits)) {
    const product = await findByBarcode(digits);
    return product ? [{ ...product, matchScore: 1, matchReason: "Same barcode" }] : [];
  }
  // What was typed counts for more than the brand on the receipt.
  const typedBrand = brand && brandAgrees(brand, { name: query }) ? brand : null;
  return findProducts({ productName: query, brand: typedBrand }, storeName);
}

/** A product barcode printed on the line. Some chains leave off its check digit. */
function printedBarcode(item: ReceiptItem): string | undefined {
  // Before matching, a linked product can only have come from the reader.
  return item.matchedProduct?.upc ?? item.rawText.match(/\d{12,13}/)?.[0];
}

/**
 * Check a remembered match before using it. Someone may have confirmed a wrong
 * one, and it would otherwise come back on every receipt after that.
 */
async function checkMemory(
  item: ReceiptItem,
  hit: MemoryHit,
  storeName: string | null | undefined,
  ask: AskBarcode,
): Promise<Pick<ReceiptItem, "matchedProduct" | "matchConfidence" | "matchMethod"> | null> {
  // The barcode on the line outranks what a similar line was last time.
  const printed = printedBarcode(item);
  if (printed && normalizeBarcode(printed) !== normalizeBarcode(hit.upc)) return null;
  const { product } = await ask(hit.upc);
  const matchedProduct: MatchedProduct = {
    ...product,
    upc: hit.upc,
    name: hit.displayName || product?.name || item.productName,
    nameFrom: undefined, // Someone confirmed it on an earlier receipt.
  };
  if (isOtherStoresBrand(matchedProduct, storeName)) return null;
  const otherBrand = !!item.brand && !!product?.brand && !brandAgrees(item.brand, matchedProduct);
  return {
    matchedProduct,
    matchConfidence: otherBrand && hit.confidenceLevel === "high" ? "medium" : hit.confidenceLevel,
    matchMethod: "historical",
  };
}

/**
 * Match a single receipt item to the best product.
 *
 * @param memory  Optional learned-memory provider. When supplied, a memory hit
 *                short-circuits the network entirely.
 */
export async function matchReceiptItem(
  item: ReceiptItem,
  memory?: ShorthandMemoryProvider,
  storeName?: string | null,
  ask: AskBarcode = barcodeAsker(),
): Promise<{
  matchedProduct: MatchedProduct | null;
  matchConfidence: ConfidenceLevel;
  matchMethod: MatchMethod;
  alternativeMatches: ProductSearchResult[];
  searchFailed?: boolean;
}> {
  // ---- 1. UPC printed directly on the receipt line ----
  // It names the exact product, so it beats any search by name. Some chains
  // print the number without its check digit; those only count if they turn
  // out to be a known product.
  const printedUpc = printedBarcode(item);
  if (printedUpc) {
    const { product, failed } = await ask(printedUpc);
    if (product) {
      return {
        matchedProduct: product,
        matchConfidence: product.nameFrom ? "medium" : "high",
        matchMethod: "upc_receipt",
        alternativeMatches: [],
      };
    }
    const { isValid, checkDigitValid, normalized } = validateBarcode(printedUpc);
    if (isValid && checkDigitValid && !isStoreMadeCode(normalized)) {
      // The barcode is certain. What it's called is only the reader's guess.
      return {
        matchedProduct: { upc: normalized, name: item.productName, brand: item.brand ?? undefined, nameFrom: "reader" },
        matchConfidence: "medium",
        matchMethod: "upc_receipt",
        alternativeMatches: [],
        searchFailed: failed,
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
          const remembered = await checkMemory(item, hit, storeName, ask);
          if (remembered) return { ...remembered, alternativeMatches: [] };
        }
      } catch (err) {
        // Memory is an optimization — never let it break matching
        console.warn("[ProductMatcher] memory lookup failed, falling through:", err);
      }
    }
  }

  // ---- 3. Open Food Facts search ----
  const results = await findProducts(item, storeName);
  const confidence = scoreToLevel(results[0]?.matchScore ?? 0);

  // A poor fit is offered as a suggestion, never linked: once it's linked, one
  // tap files the price under the wrong product.
  if (confidence === "low") {
    return {
      matchedProduct: null,
      matchConfidence: "low",
      matchMethod: "unmatched",
      alternativeMatches: results.slice(0, 6),
    };
  }

  const { matchScore: _score, matchReason: _reason, ...matchedProduct } = results[0];
  return {
    matchedProduct,
    matchConfidence: confidence,
    matchMethod: confidence === "high" ? "exact_name" : "fuzzy_name",
    alternativeMatches: results.slice(1, 7),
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
  memory?: ShorthandMemoryProvider,
  storeName?: string | null
): Promise<ReceiptItem[]> {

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

  const ask = barcodeAsker();
  const matchOne = async (item: ReceiptItem): Promise<ReceiptItem> => {
    if (!isProductLine(item)) return item;

    // ---- Fast path: learned memory ----
    const normKey = normalizedByItemId.get(item.id);
    const hit = normKey ? memoryHits[normKey] : undefined;
    if (hit && hit.confidenceLevel !== "low") {
      const remembered = await checkMemory(item, hit, storeName, ask);
      if (remembered) {
        return {
          ...item,
          ...remembered,
          flags: { ...item.flags, needsReview: remembered.matchConfidence !== "high" },
        };
      }
    }

    // ---- Slow path: network search ----
    try {
      const { alternativeMatches, ...match } = await matchReceiptItem(item, undefined, storeName, ask);
      return {
        ...item,
        ...match,
        suggestions: alternativeMatches,
        flags: { ...item.flags, needsReview: match.matchConfidence !== "high" },
      };
    } catch (error) {
      console.error("[ProductMatcher] Couldn't look up an item:", error);
      return {
        ...item,
        matchedProduct: null,
        matchConfidence: "low",
        matchMethod: "unmatched",
        searchFailed: true,
        flags: { ...item.flags, needsReview: true },
      };
    }
  };

  // A few at a time: quick for the shopper, easy on a free database.
  const results: ReceiptItem[] = [];
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await matchOne(items[i]);
      onProgress?.(++done, items.length);
    }
  };
  await Promise.all(Array.from({ length: 3 }, worker));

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
