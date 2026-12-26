/**
 * Price Basis Inference
 * 
 * Automatically detects price basis from shelf tag text (e.g., "PER OZ", "PER LB", "EA")
 * to avoid forcing users to manually select "Total price" vs "Unit price".
 */

import { labelDealText, labelPrices, labelPromotion, type Promotion } from "./deal";
import { parsePackageSize } from "./scanner/packageSize";
import { tagDetailsFromLabel } from "./scanner/tagDetails";
import type { ShelfLabelData } from "./scanner/types";

export type PriceBasis = "each" | "lb" | "oz" | "100ct" | "fl_oz" | "gal" | "ct" | "kg" | "g";

export interface InferredPriceData {
  /** What one costs without any deal, in cents */
  displayPriceCents: number;
  /** The inferred basis for the display price */
  priceBasis: PriceBasis;
  /** Confidence in the inference */
  confidence: "high" | "medium" | "low";
  /** The unit price in cents if detected (smaller number, e.g., "17.48¢/oz") */
  unitPriceCents?: number;
  /** The unit for the unit price (e.g., "oz") */
  unitBasis?: string;
  /** Whether the item appears to be variable-weight (produce/deli) */
  isVariableWeight: boolean;
  /** If size range detected (e.g., "9-14 oz"), min value */
  sizeMin?: number;
  /** If size range detected, max value */
  sizeMax?: number;
  /** Size unit (e.g., "oz") */
  sizeUnit?: string;
  /** Detected promotion text */
  promotionText?: string;
  /** Computed effective price per unit if promotion detected */
  promotionEffectiveCents?: number;
  /** The deal's terms: how many, how much, until when */
  promotion?: Promotion;
  /** Everything else the tag printed */
  tagDetails?: ReturnType<typeof tagDetailsFromLabel>;
  /** Reason for the inference (for UI "why?" explanations) */
  inferenceReason: string;
}

// Patterns to detect price basis from shelf tag OCR text
const UNIT_PATTERNS: Array<{ pattern: RegExp; basis: PriceBasis; isVariable: boolean }> = [
  // Per lb patterns (variable weight)
  { pattern: /\b(?:per|\/)\s*lb\.?\b/i, basis: "lb", isVariable: true },
  { pattern: /\$[\d.]+\s*\/\s*lb\.?\b/i, basis: "lb", isVariable: true },
  { pattern: /\blb\.?\s*@/i, basis: "lb", isVariable: true },
  
  // Per oz patterns
  { pattern: /\b(?:per|\/)\s*oz\.?\b/i, basis: "oz", isVariable: false },
  { pattern: /\$[\d.]+\s*\/\s*oz\.?\b/i, basis: "oz", isVariable: false },
  { pattern: /[\d.]+[¢c]\s*\/?\s*oz\.?\b/i, basis: "oz", isVariable: false },
  
  // Per fl oz patterns
  { pattern: /\b(?:per|\/)\s*fl\.?\s*oz\.?\b/i, basis: "fl_oz", isVariable: false },
  
  // Per gallon patterns
  { pattern: /\b(?:per|\/)\s*gal(?:lon)?\.?\b/i, basis: "gal", isVariable: false },
  
  // Per count patterns
  { pattern: /\b(?:per|\/)\s*(?:ea|each)\.?\b/i, basis: "each", isVariable: false },
  { pattern: /\b(?:per|\/)\s*ct\.?\b/i, basis: "ct", isVariable: false },
  { pattern: /\b(?:per|\/)\s*100\s*ct\.?\b/i, basis: "100ct", isVariable: false },
  
  // Metric patterns
  { pattern: /\b(?:per|\/)\s*kg\.?\b/i, basis: "kg", isVariable: true },
  { pattern: /\b(?:per|\/)\s*g\.?\b/i, basis: "g", isVariable: false },
];

// Promotion patterns
const PROMOTION_PATTERNS: Array<{ pattern: RegExp; extractor: (match: RegExpMatchArray) => { count: number; totalCents: number } | null }> = [
  // BOGO patterns
  { 
    pattern: /\bBOGO\b/i, 
    extractor: () => null // needs display price context
  },
  { 
    pattern: /\bBuy\s*1?\s*Get\s*1\s*(?:Free)?\b/i, 
    extractor: () => null
  },
  // X for $Y patterns (e.g., "2/$5", "2 for $5")
  { 
    pattern: /(\d+)\s*(?:for|\/)\s*\$(\d+(?:\.\d{2})?)/i,
    extractor: (match) => {
      const count = parseInt(match[1], 10);
      const total = parseFloat(match[2]) * 100;
      return { count, totalCents: total };
    }
  },
  // Must buy X patterns (e.g., "Must buy 4 @ $2.50 each")
  {
    pattern: /must\s*buy\s*(\d+)/i,
    extractor: () => null
  },
];

// Size range pattern (e.g., "9-14 OZ", "9 - 14 oz")
const SIZE_RANGE_PATTERN = /(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)\s*(oz|lb|fl\s*oz|ct|g|kg)/i;

// Note: Single size pattern regex reserved for future use
// const SIZE_PATTERN = /(\d+(?:\.\d+)?)\s*(oz|lb|fl\s*oz|ct|g|kg|gal)/i;

/**
 * Infer price basis and related data from shelf tag OCR text
 */
export function inferPriceBasis(
  ocrText: string,
  displayPriceCents: number
): InferredPriceData {
  const result: InferredPriceData = {
    displayPriceCents,
    priceBasis: "each",
    confidence: "medium",
    isVariableWeight: false,
    inferenceReason: "No unit indicator found; defaulting to per-item price",
  };

  const normalizedText = ocrText.toLowerCase();

  // 1. Check for explicit unit patterns
  for (const { pattern, basis, isVariable } of UNIT_PATTERNS) {
    if (pattern.test(ocrText)) {
      result.priceBasis = basis;
      result.isVariableWeight = isVariable;
      result.confidence = "high";
      result.inferenceReason = `Detected "${basis}" from shelf tag text`;
      break;
    }
  }

  // 2. Try to extract unit price (the smaller number, e.g., "17.48¢/oz")
  const unitPriceMatch = ocrText.match(/(\d+(?:\.\d+)?)\s*[¢c]\s*(?:\/|per)\s*(oz|lb|fl\s*oz|100\s*ct|ct|g)/i);
  if (unitPriceMatch) {
    const cents = parseFloat(unitPriceMatch[1]);
    result.unitPriceCents = cents;
    result.unitBasis = normalizeUnit(unitPriceMatch[2]);
  } else {
    // Try dollar format for unit price
    const dollarUnitMatch = ocrText.match(/\$(\d+(?:\.\d+)?)\s*(?:\/|per)\s*(oz|lb|fl\s*oz|100\s*ct|ct|g)/i);
    if (dollarUnitMatch) {
      result.unitPriceCents = Math.round(parseFloat(dollarUnitMatch[1]) * 100);
      result.unitBasis = normalizeUnit(dollarUnitMatch[2]);
    }
  }

  // 3. Check for size range (e.g., "9-14 oz")
  const rangeMatch = ocrText.match(SIZE_RANGE_PATTERN);
  if (rangeMatch) {
    result.sizeMin = parseFloat(rangeMatch[1]);
    result.sizeMax = parseFloat(rangeMatch[2]);
    result.sizeUnit = normalizeUnit(rangeMatch[3]);
    result.inferenceReason += `; Range size detected: ${result.sizeMin}-${result.sizeMax} ${result.sizeUnit}`;
  }

  // 4. Check for promotions
  for (const { pattern, extractor } of PROMOTION_PATTERNS) {
    const promoMatch = ocrText.match(pattern);
    if (promoMatch) {
      result.promotionText = promoMatch[0];
      const extracted = extractor(promoMatch);
      if (extracted) {
        result.promotionEffectiveCents = Math.round(extracted.totalCents / extracted.count);
        result.inferenceReason += `; Promotion "${promoMatch[0]}" detected (effective: ${result.promotionEffectiveCents}¢ each)`;
      }
      break;
    }
  }

  // 5. Adjust confidence based on context
  if (result.priceBasis === "each" && !hasExplicitEachIndicator(ocrText)) {
    // No explicit indicator - could be a unit price
    if (normalizedText.includes("produce") || 
        normalizedText.includes("deli") || 
        normalizedText.includes("meat") ||
        normalizedText.includes("seafood")) {
      result.confidence = "low";
      result.inferenceReason = "May be variable-weight item (produce/deli/meat); please verify";
    }
  }

  return result;
}

/**
 * Check if OCR text has an explicit "each" or "ea" indicator
 */
function hasExplicitEachIndicator(text: string): boolean {
  return /\b(?:per\s*)?(?:ea|each)\b/i.test(text);
}

/**
 * Normalize unit strings to consistent format
 */
function normalizeUnit(unit: string): string {
  const normalized = unit.toLowerCase().replace(/\s+/g, "_").replace(/\.$/, "");
  const mapping: Record<string, string> = {
    "oz": "oz",
    "lb": "lb",
    "fl_oz": "fl_oz",
    "100_ct": "100ct",
    "ct": "ct",
    "g": "g",
    "kg": "kg",
    "gal": "gal",
    "gallon": "gal",
  };
  return mapping[normalized] || normalized;
}

/**
 * Format price basis for display (e.g., "Each", "Per lb", "Per oz")
 */
export function formatPriceBasis(basis: PriceBasis): string {
  const labels: Record<PriceBasis, string> = {
    each: "Each",
    lb: "Per lb",
    oz: "Per oz",
    fl_oz: "Per fl oz",
    gal: "Per gal",
    ct: "Per ct",
    "100ct": "Per 100 ct",
    kg: "Per kg",
    g: "Per g",
  };
  return labels[basis] || basis;
}

/**
 * Format unit price for display (e.g., "17.48¢/oz", "$2.99/lb")
 */
export function formatUnitPrice(cents: number, unit: string): string {
  if (cents < 100) {
    return `${cents.toFixed(cents % 1 === 0 ? 0 : 2)}¢/${unit.replace("_", " ")}`;
  }
  return `$${(cents / 100).toFixed(2)}/${unit.replace("_", " ")}`;
}

const VALID_BASES: PriceBasis[] = ["each", "lb", "oz", "100ct", "fl_oz", "gal", "ct", "kg", "g"];

/** Coerce a vision-model basis string to a known PriceBasis (defaults to "each"). */
function toPriceBasis(basis: string | null | undefined): PriceBasis {
  if (!basis) return "each";
  const normalized = basis.toLowerCase().replace(/\s+/g, "_").replace(/\.$/, "") as PriceBasis;
  return VALID_BASES.includes(normalized) ? normalized : "each";
}

function numberConfidenceToLevel(confidence: number): "high" | "medium" | "low" {
  if (confidence >= 0.8) return "high";
  if (confidence >= 0.5) return "medium";
  return "low";
}

/**
 * Map the vision model's rich shelf-label output into our InferredPriceData.
 * This is the primary path now — the regex `inferPriceBasis` is a fallback for
 * when only raw text (no structured label) is available.
 */
export function shelfLabelToInferred(label: ShelfLabelData): InferredPriceData | null {
  const prices = labelPrices(label);
  if (!prices) return null;
  const { priceCents, dealCents } = prices;

  const size = parsePackageSize(label.sizeText, {
    alternatives: label.sizeAlternatives,
    packCount: label.packCount,
  });
  // "SAVE 4.99 LB" on "4 lbs or more" gives a price per pound without a "/lb".
  const soldLoose = label.displayPrice == null && size?.unit === "lb" && size.max === undefined;
  const priceBasis = toPriceBasis(label.displayBasis ?? label.savingsBasis ?? (soldLoose ? "lb" : null));
  const reasons: string[] = [`Read "${priceBasis}" price from tag`];

  const result: InferredPriceData = {
    displayPriceCents: priceCents,
    priceBasis,
    confidence: prices.uncertain ? "low" : numberConfidenceToLevel(label.confidence),
    isVariableWeight: label.isVariableWeight === true || priceBasis === "lb" || priceBasis === "kg",
    sizeMin: size?.min,
    sizeMax: size?.max,
    sizeUnit: size?.unit,
    promotionText: labelDealText(label),
    promotionEffectiveCents: dealCents,
    promotion: labelPromotion(label),
    tagDetails: tagDetailsFromLabel(label),
    inferenceReason: "",
  };

  const unit = unitPrices(label, prices, priceBasis, size);
  if (unit) {
    result.unitPriceCents = unit.regular;
    result.unitBasis = unit.basis;
    if (result.promotion && unit.deal !== undefined) result.promotion.unitPriceCents = unit.deal;
    reasons.push(`unit price ${unit.regular}¢/${unit.basis ?? "?"}`);
  }
  if (result.promotionText) reasons.push(`promo "${result.promotionText}"`);

  result.inferenceReason = reasons.join("; ");
  return result;
}

/** Unit prices keep fractions of a cent: 9.16¢ an ounce is not 9¢. */
const roundUnitPrice = (cents: number) => Math.round(cents * 100) / 100;

/**
 * The price per ounce (or other unit), without and with the deal. A tag prints
 * only one of them: Publix's "2 for $10.00, 10.42¢ per oz" is the deal's.
 */
function unitPrices(
  label: ShelfLabelData,
  { priceCents, dealCents }: { priceCents: number; dealCents?: number },
  priceBasis: PriceBasis,
  size: ReturnType<typeof parsePackageSize>,
): { regular: number; deal?: number; basis?: string } | null {
  const oneSize = priceBasis === "each" && size && size.min === size.max ? size : null;
  const deal = dealCents !== undefined && dealCents < priceCents ? dealCents : undefined;

  if (label.unitPrice == null || !Number.isFinite(label.unitPrice) || label.unitPrice <= 0) {
    if (!oneSize) return null;
    return {
      regular: roundUnitPrice(priceCents / oneSize.min),
      deal: deal && roundUnitPrice(deal / oneSize.min),
      basis: oneSize.unit,
    };
  }

  const printed = label.unitPrice * 100;
  const basis = label.unitBasis ?? undefined;
  if (deal === undefined) return { regular: roundUnitPrice(printed), basis };

  // Tags write "oz" for liquids too, so those two count as the same unit here.
  const sameUnit = oneSize && basis && oneSize.unit.replace("fl_", "") === basis.replace("fl_", "");
  const forDeal = sameUnit
    ? Math.abs(printed * oneSize.min - deal) < Math.abs(printed * oneSize.min - priceCents)
    : Math.round((label.displayPrice ?? 0) * 100) === deal;
  return forDeal
    ? { regular: roundUnitPrice((printed * priceCents) / deal), deal: roundUnitPrice(printed), basis }
    : { regular: roundUnitPrice(printed), deal: roundUnitPrice((printed * deal) / priceCents), basis };
}

/**
 * Bases where the unit price is charged per *small* unit, so it must be far
 * below the package price. Deliberately EXCLUDES lb/kg: a sub-pound package
 * legitimately has a per-lb price above its shelf price (8 oz at $3.99 is
 * $7.98/lb), so the correction below would corrupt those.
 */
const SUB_UNIT_BASES = new Set(["oz", "fl_oz", "g", "ml"]);

/**
 * Repair cents-read-as-dollars on a shelf-tag unit price.
 *
 * Tags print unit prices in cents ("14.56¢ PER OZ") and vision models
 * intermittently transcribe the numeral without applying the ¢. Observed on
 * real tags: display $4.99 with unit "15.59/oz" — implying a 0.32 oz package,
 * which does not exist in grocery.
 *
 * For per-small-unit bases only, a unit price ABOVE the package price is
 * physically impossible, so it is a factor-of-100 error. Deterministic and
 * exact — prompt instructions alone did not reliably prevent this.
 */
export function repairUnitPriceMagnitude(
  displayPrice: number | null,
  unitPrice: number | null,
  unitBasis: string | null,
): { unitPrice: number | null; corrected: boolean } {
  if (
    displayPrice == null ||
    unitPrice == null ||
    !unitBasis ||
    !SUB_UNIT_BASES.has(unitBasis.toLowerCase())
  ) {
    return { unitPrice, corrected: false };
  }
  if (unitPrice > displayPrice) {
    return { unitPrice: unitPrice / 100, corrected: true };
  }
  return { unitPrice, corrected: false };
}

/**
 * Inverse of `shelfLabelToInferred`: turn the (possibly user-edited)
 * InferredPriceData back into a ShelfLabelData.
 *
 * Used to produce the GOLD training label after a user confirms or corrects a
 * scan, so predicted and corrected labels share one schema and can be diffed
 * field-by-field.
 */
export function inferredToShelfLabel(
  inferred: InferredPriceData,
  base?: Partial<ShelfLabelData>
): ShelfLabelData {
  // Whatever the shopper left alone stays exactly as the tag printed it.
  const read = base ? shelfLabelToInferred(base as ShelfLabelData) : null;
  const kept = (key: "displayPriceCents" | "priceBasis" | "unitPriceCents" | "unitBasis" | "promotionText") =>
    read !== null && read[key] === inferred[key];

  const promoText = inferred.promotionText ?? null;
  const effectiveEach =
    inferred.promotionEffectiveCents != null ? inferred.promotionEffectiveCents / 100 : null;
  const { sizeMin, sizeMax, sizeUnit } = inferred;
  const size = sizeMin != null && sizeUnit
    ? `${sizeMax != null && sizeMax !== sizeMin ? `${sizeMin}-${sizeMax}` : sizeMin} ${sizeUnit}`
    : null;

  return {
    ...base,
    displayPrice: kept("displayPriceCents") ? (base!.displayPrice ?? null) : inferred.displayPriceCents / 100,
    displayBasis: kept("priceBasis") ? (base!.displayBasis ?? null) : inferred.priceBasis,
    unitPrice: kept("unitPriceCents")
      ? (base!.unitPrice ?? null)
      : inferred.unitPriceCents != null ? inferred.unitPriceCents / 100 : null,
    unitBasis: kept("unitBasis") ? (base!.unitBasis ?? null) : (inferred.unitBasis ?? null),
    isVariableWeight: kept("priceBasis") ? base!.isVariableWeight === true : inferred.isVariableWeight,
    sizeText: base?.sizeText ?? (read ? null : size),
    promo: kept("promotionText")
      ? (base!.promo ?? null)
      : promoText || effectiveEach != null
        ? { type: null, text: promoText, quantity: null, totalPrice: null, effectiveEach }
        : null,
    productName: base?.productName ?? null,
    confidence:
      inferred.confidence === "high" ? 0.95 : inferred.confidence === "medium" ? 0.7 : 0.4,
  };
}

/**
 * Check if UPC can be derived from shelf tag code
 * Many stores use a format where shelf tag contains UPC with check digit computable
 */
export function tryDeriveUpcFromShelfTag(shelfTagCode: string): string | null {
  // Clean the code - remove any non-digits
  const digits = shelfTagCode.replace(/\D/g, "");
  
  // Standard UPC-A is 12 digits
  if (digits.length === 11) {
    // Missing check digit - compute it
    const checkDigit = computeUpcCheckDigit(digits);
    return digits + checkDigit;
  }
  
  if (digits.length === 12) {
    // Verify check digit
    const withoutCheck = digits.slice(0, 11);
    const expectedCheck = computeUpcCheckDigit(withoutCheck);
    if (digits[11] === expectedCheck) {
      return digits;
    }
  }

  // EAN-13 is 13 digits
  if (digits.length === 12) {
    const checkDigit = computeEanCheckDigit(digits);
    return digits + checkDigit;
  }

  if (digits.length === 13) {
    const withoutCheck = digits.slice(0, 12);
    const expectedCheck = computeEanCheckDigit(withoutCheck);
    if (digits[12] === expectedCheck) {
      return digits;
    }
  }

  return null;
}

/**
 * Compute UPC-A check digit
 */
function computeUpcCheckDigit(digits11: string): string {
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    const digit = parseInt(digits11[i], 10);
    sum += (i % 2 === 0) ? digit * 3 : digit;
  }
  const remainder = sum % 10;
  return remainder === 0 ? "0" : String(10 - remainder);
}

/**
 * Compute EAN-13 check digit
 */
function computeEanCheckDigit(digits12: string): string {
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = parseInt(digits12[i], 10);
    sum += (i % 2 === 0) ? digit : digit * 3;
  }
  const remainder = sum % 10;
  return remainder === 0 ? "0" : String(10 - remainder);
}

/**
 * Parse raw price text (from OCR) to cents
 */
export function parsePriceToCents(raw: string | undefined): number | null {
  if (!raw) return null;
  
  // Handle cent format first (e.g., "99¢" or "99c")
  const centMatch = raw.match(/(\d+(?:\.\d+)?)\s*[¢c]/i);
  if (centMatch) {
    return Math.round(parseFloat(centMatch[1]));
  }
  
  // Handle dollar format (e.g., "$3.99" or "3.99")
  const cleaned = raw.replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  
  const num = parseFloat(cleaned);
  if (!Number.isFinite(num)) return null;
  
  return Math.round(num * 100);
}
