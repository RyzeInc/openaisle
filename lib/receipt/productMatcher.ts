// lib/receipt/productMatcher.ts

/**
 * Product Matcher for Receipt Items
 *
 * Resolution ladder — cheapest and most accurate first:
 *
 *   1. UPC printed on the receipt line          → exact, free. If no database
 *      lists it, the name is only a guess and the shopper is asked to check it
 *   2. Learned shorthand memory (our own DB)    → instant, free, improves with use
 *   3. Products already in OpenAisle, by name   → our own DB, free. Names from
 *      the store's own list count too, with or without a barcode
 *   4. Open Food Facts search, all sections     → network, generic. Then what
 *      shops list, which is limited, so only when nothing there fits
 *   5. Unmatched → user picks or names it, and we LEARN it → feeds step 2 forever
 *
 * How a search result is judged (brand, store, name) is in matchScore.ts.
 *
 * Step 2 is the difference between a system that stays the same forever and
 * one that gets better every time somebody scans a receipt. The memory is
 * keyed by `normalizeShorthand().key` (see shorthandNormalizer.ts), so "GRN BELL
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
import { canonicalBrand } from "@/lib/brands";
import { certainNames } from "@/lib/knownNames";
import { joinInitials } from "@/lib/productNames";
import { OTHER_LANGUAGES, ProductSearchError, searchFood, searchOtherSections, searchShopListings, type PublicProduct } from "@/lib/publicSearch";
import { normalizeShorthand, toChainKey } from "./shorthandNormalizer";
import {
  brandAgrees,
  brandKeywords,
  isOtherStoresBrand,
  scoreProduct,
  scoreToLevel,
} from "./matchScore";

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

/** `fromList`: only a name on a store's list so far. See lib/knownNames.ts. */
type OurProduct = MatchedProduct & { fromList?: boolean };

/** Products already in OpenAisle, whoever named them. Null when it can't be asked. */
async function searchOurs(wordings: string[], storeName?: string | null): Promise<OurProduct[] | null> {
  const asked = wordings.map((q) => ["q", q]);
  if (storeName) asked.push(["chain", toChainKey(storeName)]);
  try {
    const response = await fetch(`/api/products?${new URLSearchParams(asked)}`, { signal: AbortSignal.timeout(6000) });
    return response.ok ? ((await response.json()).products ?? []) : null;
  } catch {
    return null;
  }
}

/** Asks our own database, then every public one. Null when nobody lists it. */
async function findByBarcode(upc: string): Promise<MatchedProduct | null> {
  let response: Response;
  try {
    // Longer than the search: several databases may be asked in turn.
    response = await fetch(`/api/products/${encodeURIComponent(upc)}`, { signal: AbortSignal.timeout(15_000) });
  } catch (err) {
    throw new ProductSearchError(String(err));
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new ProductSearchError(`Barcode lookup answered ${response.status}`);
  const { found, product, named } = await response.json();
  return found ? { ...product, brand: canonicalBrand(product.brand), nameFrom: named === "shopper" ? "shopper" : undefined } : null;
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
function readBrand(brands: PublicProduct["brands"]): string | undefined {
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

function toMatchedProduct(product: PublicProduct): MatchedProduct {
  return {
    upc: product.code,
    name: product.product_name_en || product.product_name || "Unknown Product",
    brand: canonicalBrand(readBrand(product.brands)),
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

/** Ours, in the shape the public databases use, to be judged the same way. */
const asPublic = (p: MatchedProduct): PublicProduct => ({
  code: p.upc,
  product_name: p.name,
  brands: p.brand ? [p.brand] : undefined,
  quantity: p.sizeText,
  image_url: p.imageUrl,
  categories_tags: p.categories,
});

function rank(
  products: PublicProduct[],
  line: { productName: string; brand?: string | null; sizeText?: string | null },
  storeName?: string | null,
  fromShops: ReadonlySet<PublicProduct> = new Set(),
  ours: ReadonlyMap<PublicProduct, OurProduct> = new Map(),
): ProductSearchResult[] {
  const seen = new Set<string>();
  const certain = certainNames(line, [...ours.values()].filter((p) => p.fromList));
  return products
    .filter((p) => p.code && (p.product_name_en || p.product_name) && !seen.has(normalizeBarcode(p.code)) && seen.add(normalizeBarcode(p.code)))
    .map((p) => {
      const known = ours.get(p);
      const { fromList, ...product }: OurProduct = known ?? toMatchedProduct(p);
      const countries = p.countries_tags ?? [];
      const abroad = countries.length > 0 && !countries.includes("en:united-states");
      let matchScore = Math.max(0, scoreProduct(line, product) - (abroad ? 0.25 : 0));
      // Fine to suggest, not to assume: the same code is another item elsewhere.
      // And shops list each size and shade apart, which a receipt can't settle.
      if ((!known && p.code.length > 8 && isStoreMadeCode(p.code)) || fromShops.has(p)) matchScore = Math.min(matchScore, 0.7 + matchScore / 20);
      if (fromList && !certain.has(known!)) matchScore = Math.min(matchScore, 0.6 + matchScore / 25);
      return {
        ...product,
        known: !!known,
        matchScore,
        matchReason: matchScore >= 0.8 ? "Strong match" : matchScore >= 0.65 ? "Partial match" : "Weak match",
      };
    })
    .filter((p) => !isOtherStoresBrand(p, storeName))
    // Near enough equal, one we already have is likelier to be what people here
    // buy. Then one with a picture is easier to recognize.
    .sort((a, b) => b.matchScore + (b.known ? 0.03 : 0) - (a.matchScore + (a.known ? 0.03 : 0)) || Number(!!b.imageUrl) - Number(!!a.imageUrl))
    .map(({ known: _known, ...p }) => p);
}

/** Wordings to try, most exact first. */
export function searchPhrases(line: { productName: string; brand?: string | null; searchQuery?: string }): string[] {
  const brand = brandKeywords(line.brand).join(" ");
  const words = joinInitials(line.productName)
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

/**
 * Our own products first. Only when none of them fits are the public databases
 * asked, one wording after another until something does.
 *
 * Throws when nothing was found but not everyone could be asked, because that
 * isn't the same as nobody having it.
 */
async function findProducts(
  line: { productName: string; brand?: string | null; searchQuery?: string; sizeText?: string | null },
  storeName?: string | null,
  /** Someone typed it. They've been shown ours already, and want the rest. */
  typed = false,
): Promise<ProductSearchResult[]> {
  const found: PublicProduct[] = [];
  const fromShops = new Set<PublicProduct>();
  const ours = new Map<PublicProduct, OurProduct>();
  const ranked = () => rank(found, line, storeName, fromShops, ours);
  const best = () => ranked()[0]?.matchScore ?? 0;
  // Without a brand nothing scores "high", so a decent fit is as good as it gets.
  const goodEnough = line.brand ? 0.9 : 0.7;
  const phrases = searchPhrases(line);
  if (!phrases.length) return [];
  let failure: unknown;

  if (!typed) {
    const known = await searchOurs(phrases, storeName);
    if (!known) failure = new ProductSearchError("Our own products couldn't be searched");
    for (const product of known ?? []) {
      const listed = asPublic(product);
      ours.set(listed, product);
      found.push(listed);
    }
    if (best() >= goodEnough) return ranked();
  }

  const food = async () => {
    for (const phrase of phrases) {
      try {
        found.push(...(await searchFood(phrase)));
      } catch (err) {
        failure = err;
        return;
      }
      if (best() >= goodEnough) return;
    }
  };
  /** The same section in other languages, for what nobody added in English. */
  const abroad = async () => {
    const brand = brandKeywords(line.brand).join(" ");
    const unbranded = phrases.find((p) => !brand || !p.includes(brand)) ?? phrases[0];
    try {
      found.push(...(await searchFood(unbranded, OTHER_LANGUAGES)));
    } catch (err) {
      failure = err;
    }
  };
  const others = async () => {
    const more = await searchOtherSections(phrases[0], !typed);
    if (more) found.push(...more);
    else failure ??= new ProductSearchError("Not every section could be searched");
  };

  if (typed) await Promise.all([food(), abroad(), others()]);
  else {
    await food();
    // Loose produce is listed in English, if at all.
    if (best() < goodEnough) await Promise.all([others(), line.brand ? abroad() : undefined]);
  }
  // Nothing that could be linked. Loose produce has no barcode to find.
  if (scoreToLevel(best()) === "low" && (typed || line.brand)) {
    // The reader leaves letters it couldn't make out of its own wording.
    const listed = await searchShopListings(joinInitials(line.searchQuery ?? "").trim() || phrases[0], !typed);
    for (const product of listed ?? []) {
      if (isStoreMadeCode(product.code)) continue; // Some shops list their own numbers.
      fromShops.add(product);
      found.push(product);
    }
  }
  const results = ranked();
  if (!results.length && failure) throw failure;
  return results;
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
  const [known, listed] = await Promise.all([
    searchOurs([query], storeName),
    findProducts({ productName: query, brand: typedBrand }, storeName, true).catch((err: unknown) => err as Error),
  ]);
  const ours = known ?? [];
  if (listed instanceof Error && ours.length === 0) throw listed;
  if (known === null && !(listed instanceof Error) && listed.length === 0) {
    throw new ProductSearchError("Our own products couldn't be searched");
  }
  // Ours come first: they're what people here actually buy.
  const seen = new Set(ours.map((p) => normalizeBarcode(p.upc)));
  return [
    ...ours.map(({ fromList: _fromList, ...p }) => ({ ...p, matchScore: 1, matchReason: "In OpenAisle" })),
    ...(listed instanceof Error ? [] : byWordsTyped(query, listed).filter((p) => !seen.has(normalizeBarcode(p.upc)))),
  ];
}

/** What someone types can hold the brand, so products with every word come first. */
function byWordsTyped(query: string, products: ProductSearchResult[]): ProductSearchResult[] {
  const plain = (text: string) => joinInitials(text).toLowerCase().replace(/['’]/g, "");
  const words = plain(query).split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w) => (w.length > 3 ? w.replace(/s$/, "") : w));
  const missing = (p: ProductSearchResult) => {
    const inside = plain(`${p.brand ?? ""} ${p.name}`);
    return words.filter((w) => !inside.includes(w)).length;
  };
  return products
    .map((p) => ({ p, missing: missing(p) }))
    .sort((a, b) => a.missing - b.missing)
    .map(({ p }) => p);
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
        const hits = await memory.lookupBatch([normalized.key]);
        const hit = hits[normalized.key];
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

  // ---- 3. Our own products by name, then the public databases ----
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
      normalizedByItemId.set(item.id, norm.key);
      keys.push(norm.key);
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
        normalized: normalized.key,
        rejectedUpc: params.replacedUpc,
      });
    } catch (err) {
      console.warn("[ProductMatcher] recordRejection failed:", err);
    }
  }

  try {
    await memory.recordConfirmation({
      normalized: normalized.key,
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
    const list = rawByKey.get(norm.key) ?? [];
    list.push(raw);
    rawByKey.set(norm.key, list);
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
