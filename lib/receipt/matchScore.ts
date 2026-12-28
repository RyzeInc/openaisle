// lib/receipt/matchScore.ts
//
// How well a product from the database fits a line on a receipt.
//
// The name alone isn't enough: every store sells an "Organic Chicken Bone
// Broth". The brand has to agree too, and a store's own brand can only have
// been bought at that store. A wrong link files a price under the wrong
// product, so when the brand can't be confirmed the shopper is asked.

import { joinInitials } from "../productNames";
import type { ConfidenceLevel } from "./types";

/** Brands sold only by one chain, with the store names they belong to. */
const STORE_BRANDS: Array<{ brand: RegExp; stores: RegExp }> = [
  { brand: /\btrader (joe|giotto|jose|ming)/, stores: /trader joe/ },
  { brand: /\b(365|whole foods)\b/, stores: /whole foods|amazon/ },
  { brand: /\b(great value|equate|marketside|sam s choice|freshness guaranteed|bettergoods)\b/, stores: /walmart|sam s/ },
  { brand: /\bmember s mark\b/, stores: /sam s/ },
  { brand: /\bkirkland\b/, stores: /costco/ },
  { brand: /\b(publix|greenwise)\b/, stores: /publix|greenwise/ },
  { brand: /\b(good gather|good and gather|market pantry|favorite day|up up)\b/, stores: /target/ },
  { brand: /\b(simply nature|friendly farms|specially selected|happy farms|millville|burman s)\b/, stores: /aldi/ },
  { brand: /\b(kroger|simple truth|private selection)\b/, stores: /kroger|harris teeter|ralphs|fred meyer|king soopers|fry s|smith s|dillons|qfc|mariano|pick n save|food 4 less|city market/ },
  { brand: /\b(signature select|o organics|lucerne)\b/, stores: /safeway|albertsons|vons|jewel|acme|shaw s|randalls|tom thumb|pavilions|star market|haggen|carrs/ },
  { brand: /\b(h e b|heb|hill country fare|central market)\b/, stores: /h e b|heb|central market/ },
  { brand: /\bwegmans\b/, stores: /wegmans/ },
  { brand: /\bwawa\b/, stores: /wawa/ },
  { brand: /\bsheetz\b/, stores: /sheetz/ },
  { brand: /\b7 (eleven|select)\b/, stores: /7 eleven|speedway|stripes/ },
  { brand: /\bquiktrip\b/, stores: /quiktrip|\bqt\b/ },
  { brand: /\bbuc ee s\b/, stores: /buc ee/ },
  { brand: /\bmeijer\b/, stores: /meijer/ },
  { brand: /\bhy vee\b/, stores: /hy vee/ },
  { brand: /\bgiant eagle\b/, stores: /giant eagle|getgo/ },
  { brand: /\b(food lion|hannaford)\b/, stores: /food lion|hannaford/ },
  { brand: /\b(shoprite|bowl basket|bowl and basket|wholesome pantry)\b/, stores: /shoprite|price rite|fresh grocer/ },
  { brand: /\b(winn dixie|southeastern grocers|se grocers)\b/, stores: /winn dixie|harveys|fresco y mas/ },
  { brand: /\blidl\b/, stores: /lidl/ },
  { brand: /\bsprouts farmers? market\b/, stores: /sprouts/ },
  { brand: /\bthe fresh market\b/, stores: /fresh market/ },
  { brand: /\b(wellsley farms|berkley jensen)\b/, stores: /\bbj/ },
  { brand: /\b(cvs|gold emblem)\b/, stores: /cvs/ },
  { brand: /\bwalgreens\b/, stores: /walgreens|duane reade/ },
  { brand: /\b(dollar general|clover valley)\b/, stores: /dollar general/ },
  { brand: /\bfamily dollar\b/, stores: /family dollar|dollar tree/ },
];

/** Words that say little about which product it is. */
const FILLER = new Set(
  ("the a an and of with in for by co inc llc ltd company brand foods food farm family market everyday value " +
    "bunch bag dozen pack pk oz lb ct count each fl ea style kitchen").split(" "),
);

/** One can't stand in for another, however alike the rest of the name is. */
const ANIMALS = new Set("chicken beef turkey pork lamb duck bison salmon tuna shrimp cod tilapia crab".split(" "));

function plain(text: string): string {
  return joinInitials(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function singular(word: string): string {
  if (word.length > 4 && word.endsWith("ies")) return word.slice(0, -3) + "y";
  if (word.length > 4 && word.endsWith("oes")) return word.slice(0, -2);
  return word.length > 3 && word.endsWith("s") && !word.endsWith("ss") ? word.slice(0, -1) : word;
}

/** The meaningful words, without possessives, plurals, filler or sizes. */
export function keywords(text: string): string[] {
  const words = plain(text.replace(/['’]s\b/gi, ""))
    .split(" ")
    .filter((w) => w && !/^\d+(\.\d+)?(oz|lb|lbs|g|kg|ml|l|ct|pk)$/.test(w) && !/^\d{1,2}$/.test(w))
    .map(singular)
    .filter((w) => !FILLER.has(w));
  return [...new Set(words)];
}

/** "365 by Whole Foods Market" is 365; "Lundberg Family Farms" is Lundberg. */
export function brandKeywords(brand: string | null | undefined): string[] {
  return brand ? keywords(brand.replace(/\s+by\s+.*$/i, "")) : [];
}

/** True when this product is another chain's own brand. */
export function isOtherStoresBrand(
  product: { name?: string; brand?: string },
  storeName: string | null | undefined,
): boolean {
  const store = plain(storeName ?? "");
  if (!store || store === "unknown" || store === "store" || store === "receipt") return false;
  // The brand decides when there is one. "Kroger-style" in a name proves nothing.
  const label = plain(product.brand || product.name || "");
  const owner = STORE_BRANDS.find((s) => s.brand.test(label));
  return !!owner && !owner.stores.test(store);
}

export function brandAgrees(
  brand: string | null | undefined,
  product: { name?: string; brand?: string },
): boolean {
  const wanted = brandKeywords(brand);
  if (wanted.length === 0) return false;
  const have = new Set(keywords(`${product.brand ?? ""} ${product.name ?? ""}`));
  const hits = wanted.filter((w) => have.has(w)).length;
  return hits >= (wanted.length <= 2 ? wanted.length : Math.ceil(wanted.length / 2));
}

/** 0 to 1. Read it with `scoreToLevel`. */
export function scoreProduct(
  line: { productName: string; brand?: string | null },
  product: { name: string; brand?: string },
): number {
  const lineBrand = new Set(brandKeywords(line.brand));
  const named = keywords(line.productName);
  const wanted = named.filter((w) => !lineBrand.has(w));
  if (wanted.length === 0) wanted.push(...named);
  if (wanted.length === 0) return 0;

  const productBrand = new Set(brandKeywords(product.brand));
  const nameWords = keywords(product.name);
  const have = new Set([...nameWords, ...productBrand]);
  const hits = wanted.filter((w) => have.has(w)).length;
  const extra = nameWords.filter((w) => !wanted.includes(w) && !lineBrand.has(w) && !productBrand.has(w)).length;

  // Words missing and words left over count alike: "Organic Carrots" isn't
  // "Organic Dressing, Carrot & Ginger Miso", though that has every word.
  let score = (2 * hits) / (wanted.length + hits + extra);
  if (wanted.includes("organic") !== have.has("organic")) score -= 0.2;
  const animals = wanted.filter((w) => ANIMALS.has(w));
  if (animals.length && !animals.some((w) => have.has(w)) && nameWords.some((w) => ANIMALS.has(w))) score = Math.min(score, 0.4);

  if (lineBrand.size > 0) {
    if (brandAgrees(line.brand, product)) score = Math.min(1, score + 0.05);
    else score = Math.min(score, product.brand ? 0.4 : 0.5); // Below the same brand, however close the name.
  } else {
    // The receipt doesn't say whose it is, so the name can't settle it. "Small
    // Soup" isn't some company's tomato soup: it has to be the same thing.
    score = Math.min(score, product.brand && extra > 0 ? 0.6 : 0.75);
  }
  return Math.max(0, score);
}

/** "low" isn't good enough to link; it's only worth offering as a suggestion. */
export function scoreToLevel(score: number): ConfidenceLevel {
  return score >= 0.8 ? "high" : score >= 0.65 ? "medium" : "low";
}
