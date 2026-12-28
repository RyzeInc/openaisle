import { canonicalBrand } from "../brands";
import { repairUnitPriceMagnitude } from "@/lib/priceBasisInference";
import { convertUnit, readUnit } from "@/lib/units";
import { parsePackageSize } from "./packageSize";
import type { ShelfLabelData } from "./types";

function coerceNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = parseFloat(v.replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function str(v: unknown): string | null {
  if (typeof v === "number") return String(v);
  return typeof v === "string" && v.trim() ? v.trim() : null;
}

/** A product code is digits, so a letter in one is a misread digit. */
function productCode(v: unknown): string | null {
  const text = str(v);
  if (!text || !/^[\dSOIlB\s-]{8,}$/.test(text)) return text;
  return text.replace(/S/g, "5").replace(/O/g, "0").replace(/[Il]/g, "1").replace(/B/g, "8");
}

/** The model's JSON, made safe to use: right types, nothing undefined. */
export function normalizeLabel(raw: Record<string, unknown>): ShelfLabelData {
  const promoRaw = (raw.promo ?? null) as Record<string, unknown> | null;
  const promo =
    promoRaw && typeof promoRaw === "object"
      ? {
          type: str(promoRaw.type),
          text: str(promoRaw.text),
          quantity: coerceNumber(promoRaw.quantity),
          totalPrice: coerceNumber(promoRaw.totalPrice),
          effectiveEach: coerceNumber(promoRaw.effectiveEach),
          buyQuantity: coerceNumber(promoRaw.buyQuantity),
          getQuantity: coerceNumber(promoRaw.getQuantity),
          percentOff: coerceNumber(promoRaw.percentOff),
          condition: str(promoRaw.condition),
          memberOnly: promoRaw.memberOnly === true,
        }
      : null;

  // "Low Price" and "Everyday Low Price" are slogans, not sales, unless the tag
  // also prints an old price or a saving.
  const slogan =
    promo?.text && /^(our |every ?day |always |new )*low(er)? prices?\W*$/i.test(promo.text) &&
    ![promo.quantity, promo.totalPrice, promo.percentOff, coerceNumber(raw.wasPrice), coerceNumber(raw.savingsAmount)].some(Boolean)
      ? promo.text
      : null;
  // Only keep a promo object if it actually carries information
  const hasPromo =
    promo && !slogan && (promo.type || promo.text || promo.quantity || promo.totalPrice || promo.effectiveEach);

  const planoRaw = (raw.planogram ?? null) as Record<string, unknown> | null;
  const plano =
    planoRaw && typeof planoRaw === "object"
      ? { facing: coerceNumber(planoRaw.facing), capacity: coerceNumber(planoRaw.capacity) }
      : null;

  const nutRaw = (raw.nutritionCallout ?? null) as Record<string, unknown> | null;
  const nutrition =
    nutRaw && typeof nutRaw === "object"
      ? {
          program: str(nutRaw.program),
          servingSize: str(nutRaw.servingSize),
          calories: coerceNumber(nutRaw.calories),
          sugarG: coerceNumber(nutRaw.sugarG),
          sodiumMg: coerceNumber(nutRaw.sodiumMg),
          fiberG: coerceNumber(nutRaw.fiberG),
          satFatG: coerceNumber(nutRaw.satFatG),
        }
      : null;
  const hasNutrition =
    nutrition && Object.values(nutrition).some((v) => v !== null && v !== undefined);

  const strArray = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length > 0) : [];

  const displayPrice = coerceNumber(raw.displayPrice);
  // A unit we don't know is kept as printed, never swapped for another.
  const unit = (v: unknown) => readUnit(str(v)) ?? str(v)?.toLowerCase() ?? null;
  const unitBasis = unit(raw.unitBasis);
  const amountFor = (packs: number | null) => {
    const size = parsePackageSize(str(raw.sizeText), { packCount: packs, unit: unitBasis });
    return size && unitBasis && size.min === size.max ? convertUnit(size.min, size.unit, unitBasis) : null;
  };
  // "6/CS" is six to a shipping case, sometimes misread as a six-pack. When the
  // unit price fits one item and not the pack, the shopper is buying one item.
  const printedUnitPrice = coerceNumber(raw.unitPrice);
  const pays = (amount: number | null) =>
    !!amount && !!displayPrice && !!printedUnitPrice &&
    [1, 100].some((scale) => Math.abs((amount * printedUnitPrice) / scale / displayPrice - 1) < 0.05);
  const readPackCount = coerceNumber(raw.packCount);
  const packCount = pays(amountFor(null)) && !pays(amountFor(readPackCount)) ? null : readPackCount;
  const amount = amountFor(packCount);
  const { unitPrice, corrected } = repairUnitPriceMagnitude(
    displayPrice,
    printedUnitPrice,
    unitBasis,
    amount,
  );
  if (corrected) {
    console.warn(
      `[Shelf OCR] unit price ${raw.unitPrice}/${unitBasis} exceeded display ` +
        `${displayPrice} — corrected cents→dollars to ${unitPrice}`,
    );
  }

  return {
    displayPrice,
    displayBasis: unit(raw.displayBasis),
    unitPrice,
    unitBasis,
    isVariableWeight: raw.isVariableWeight === true,
    sizeText: str(raw.sizeText),
    promo: hasPromo ? promo : null,
    productName: str(raw.productName),
    confidence: Math.min(1, Math.max(0, coerceNumber(raw.confidence) ?? 0)),

    // Extended retail detail
    wasPrice: coerceNumber(raw.wasPrice),
    savingsAmount: coerceNumber(raw.savingsAmount),
    savingsQuantity: coerceNumber(raw.savingsQuantity),
    savingsBasis: str(raw.savingsBasis),
    savingsUpTo: raw.savingsUpTo === true,

    brand: canonicalBrand(str(raw.brand)) ?? null,
    packCount,
    sizeAlternatives: strArray(raw.sizeAlternatives),
    secondaryItems: strArray(raw.secondaryItems),

    sku: str(raw.sku),
    upcFragment: productCode(raw.upcFragment),
    distributor: str(raw.distributor),
    distributorItemNumber: str(raw.distributorItemNumber),
    casePack: coerceNumber(raw.casePack),
    barcodePresent: raw.barcodePresent === true,
    qrPresent: raw.qrPresent === true,

    retailer: str(raw.retailer),
    storeNumber: str(raw.storeNumber),
    department: str(raw.department),
    batchNumber: str(raw.batchNumber),
    adStartDate: str(raw.adStartDate),
    priceValidUntil: str(raw.priceValidUntil),
    printDate: str(raw.printDate),
    planogram: plano && (plano.facing !== null || plano.capacity !== null) ? plano : null,

    tagType: (raw.tagType as ShelfLabelData["tagType"]) ?? null,
    labelFormat: (raw.labelFormat as ShelfLabelData["labelFormat"]) ?? null,
    badges: [...new Set([...strArray(raw.badges), ...(slogan ? [slogan] : [])])],
    quantityLimit: str(raw.quantityLimit),
    dietaryLabels: strArray(raw.dietaryLabels),
    otherText: strArray(raw.otherText),

    nutritionCallout: hasNutrition ? nutrition : null,
  };
}
