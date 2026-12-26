import { readTagDate } from "@/lib/deal";
import type { ShelfLabelData } from "./types";

/**
 * Everything else a tag prints, saved with the price it was read from. The
 * prices themselves are kept as printed too, so the maths can be redone.
 * Matches `tagDetails` in convex/lib/priceFields.ts.
 */
export function tagDetailsFromLabel(label: ShelfLabelData, now = Date.now()) {
  const details = {
    printedPrice: label.displayPrice,
    printedBasis: label.displayBasis,
    printedUnitPrice: label.unitPrice,
    printedUnitBasis: label.unitBasis,
    wasPrice: label.wasPrice,
    productName: label.productName,
    brand: label.brand,
    sizeText: label.sizeText,
    sizeAlternatives: label.sizeAlternatives,
    packCount: label.packCount,
    casePack: label.casePack,
    secondaryItems: label.secondaryItems,
    sku: label.sku,
    upcPrinted: label.upcFragment,
    distributor: label.distributor,
    distributorItemNumber: label.distributorItemNumber,
    retailer: label.retailer,
    storeNumber: label.storeNumber,
    department: label.department,
    batchNumber: label.batchNumber,
    printedOn: readTagDate(label.printDate, now),
    facings: label.planogram?.facing,
    shelfCapacity: label.planogram?.capacity,
    tagType: label.tagType,
    labelFormat: label.labelFormat,
    badges: label.badges,
    quantityLimit: label.quantityLimit,
    dietaryLabels: label.dietaryLabels,
    nutrition: label.nutritionCallout && dropEmpty(label.nutritionCallout),
    otherText: label.otherText,
  };
  return dropEmpty(details);
}

type Filled<T> = { [K in keyof T]?: NonNullable<T[K]> };

/** The database rejects nulls, and an absent field already means "not printed". */
function dropEmpty<T extends object>(value: T): Filled<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== null && v !== undefined && !(Array.isArray(v) && v.length === 0)),
  ) as Filled<T>;
}
