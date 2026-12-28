/**
 * Real product names we know before anyone has scanned the product, from a
 * store's own list. They give a receipt's shorthand something to match. They
 * aren't products yet: one becomes a product when someone saves a price for it,
 * and it can get its barcode later.
 */

import { hasNoBarcode } from "./productNames";
import { brandAgrees, brandKeywords, keywords, scoreProduct } from "./receipt/matchScore";
import { parsePackageSize } from "./scanner/packageSize";
import { convertUnit } from "./units";

export interface KnownName {
  /** Stands in for the barcode until there is one. See nameKey. */
  key: string;
  /** The chain whose list it's from. */
  chainKey: string;
  name: string;
  brand?: string;
  sizeText?: string;
  upc?: string;
}

/**
 * "Organic Carrots" with no brand is only that at the store it came from. A
 * brand is the same product everywhere.
 */
export const knownAt = (known: Pick<KnownName, "brand" | "chainKey">, chainKey?: string) =>
  !!known.brand || known.chainKey === chainKey;

export const knownUpc = (known: Pick<KnownName, "key" | "upc">) => known.upc ?? known.key;

interface Named {
  name?: string;
  brand?: string;
}

/**
 * True when a scanned barcode belongs to the item we'd matched by name. People
 * also scan because our match was wrong, and then it belongs to something else.
 */
export function isSameItem(before: Named, scanned: Named): boolean {
  if (!before.name || !scanned.name) return false;
  return scoreProduct({ productName: before.name, brand: before.brand }, { name: scanned.name, brand: scanned.brand }) >= 0.65;
}

/** The stand-in a scanned barcode takes over from, if it does. */
export function standInFor(item: { upc: string; replacedUpc?: string }): string | null {
  const { upc, replacedUpc } = item;
  return replacedUpc && replacedUpc !== upc && hasNoBarcode(replacedUpc) && !hasNoBarcode(upc) ? replacedUpc : null;
}

/** "2%", "93%", "80/20": all that tells some products apart. */
const strengths = (text: string) => (text.match(/\d+(?:\.\d+)?\s?%|\b\d{2}\/\d{1,2}\b/g) ?? []).map((s) => s.replace(/\s/g, "")).sort().join();

/** Null when either doesn't say, or they can't be compared. */
function sameSize(a?: string | null, b?: string | null): boolean | null {
  const [x, y] = [a, b].map((text) => (text ? parsePackageSize(text) : null));
  const ratio = x && y && convertUnit(y.min, y.unit, x.unit);
  return ratio ? Math.abs(ratio / x.min - 1) < 0.05 : null;
}

export interface ReceiptLine {
  productName: string;
  brand?: string | null;
  sizeText?: string | null;
}

/**
 * Which names on a store's list a receipt line can be linked to. A list has the
 * beef broth right beside the chicken broth, so close isn't good enough: every
 * word has to agree. The rest can still be suggested.
 */
export function certainNames<T extends { name: string; brand?: string; sizeText?: string }>(line: ReceiptLine, listed: T[]): Set<T> {
  const words = (item: { name: string; brand?: string | null }) => {
    const brand = new Set([...brandKeywords(line.brand), ...brandKeywords(item.brand)]);
    return keywords(item.name).filter((w) => !brand.has(w)).sort().join(" ");
  };
  const same = listed.filter((p) => {
    const wanted = words({ name: line.productName, brand: p.brand });
    if (!wanted || words(p) !== wanted || strengths(line.productName) !== strengths(p.name)) return false;
    return (!line.brand || brandAgrees(line.brand, p)) && sameSize(line.sizeText, p.sizeText) !== false;
  });
  // Sold in two sizes, or by two brands, and the receipt doesn't say which.
  const settled = same.filter((p) => sameSize(line.sizeText, p.sizeText));
  const left = settled.length ? settled : same;
  return new Set(left.length === 1 ? left : []);
}
