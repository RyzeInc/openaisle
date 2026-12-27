import type { Promotion } from "@/lib/deal";
import { hasNoBarcode } from "@/lib/productNames";
import { parsePackageSize } from "@/lib/scanner/packageSize";
import type { ParsedReceipt, ReceiptItem } from "./types";

/**
 * A price only some shoppers get. "You saved" on its own is an ordinary sale,
 * and everyone at the shelf pays that.
 */
export function isMemberPrice(item: Pick<ReceiptItem, "discountLabel" | "regularPrice">): boolean {
  return (
    !!item.regularPrice &&
    /\b(prime|members?|membership|club|card|loyalty|rewards?|digital|coupons?|employee|senior|student|circle)\b/i.test(
      item.discountLabel ?? "",
    )
  );
}

/** Points, credit and gift cards are the shopper's own money, not a sale. */
export function paidWithPoints(item: Pick<ReceiptItem, "discountLabel" | "regularPrice">): boolean {
  return (
    !!item.regularPrice &&
    /\bredem|\bredeem|\bpoints?\b|\brewards? (used|applied|cash|dollars)|gift card|store credit/i.test(item.discountLabel ?? "")
  );
}

/**
 * What one unit cost, from a receipt line.
 *
 * A receipt line shows what was paid for all of them. Saving that as the price
 * of one makes "2 @ $3.50" look like a $7.00 item. Any sale price is kept
 * beside the regular one, because the next shopper may not get it. Lines that
 * aren't a price for a product (refunds, coupons) return null.
 */
export function receiptUnitPrice(
  item: Pick<ReceiptItem, "totalPrice" | "unitPrice" | "quantity" | "rawText"> &
    Partial<Pick<ReceiptItem, "unit" | "regularPrice" | "discountLabel" | "sizeText">>,
): ReceiptPrice | null {
  const paid = item.totalPrice;
  if (!Number.isFinite(paid) || paid <= 0) return null;
  const regular = item.regularPrice && item.regularPrice > paid ? item.regularPrice : paid;

  const quantity = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 1;
  // "SUGAR 4 LB" is a package size; "2.00 lb @ 0.59/lb" was weighed.
  const weighed =
    !!item.unit || !Number.isInteger(quantity) || /(\/|\bper)\s*(lb|kg)\b/i.test(item.rawText ?? "");
  // The printed rate is exact, but it can be the sale's rate or the regular one.
  const rate = weighed && item.unitPrice && item.unitPrice > 0 ? item.unitPrice : null;
  const near = (total: number) => rate !== null && Math.abs(rate * quantity - total) < 0.02;
  const one = (total: number) => Math.round((near(total) ? rate! : total / quantity) * 100);

  const dealCents = paidWithPoints({ regularPrice: item.regularPrice, discountLabel: item.discountLabel }) ? one(regular) : one(paid);
  const priceCents = regular === paid && rate !== null ? Math.round(rate * 100) : one(regular);
  const size = weighed ? null : parsePackageSize(item.sizeText);

  return {
    priceCents,
    priceBasis: weighed ? item.unit || (/\bkg\b/i.test(item.rawText ?? "") ? "kg" : "lb") : "each",
    ...(dealCents < priceCents && {
      // "You saved" says nothing about the sale on its own.
      promotionText:
        item.discountLabel && !/^(you )?(saved?|savings?|discount)\W*$/i.test(item.discountLabel)
          ? item.discountLabel
          : "On sale",
      promotionEffectiveCents: dealCents,
      promotion: {
        type: /coupon/i.test(item.discountLabel ?? "") ? "coupon" : "sale",
        savingsCents: priceCents - dealCents,
        ...(isMemberPrice(item) && { memberOnly: true }),
      },
    }),
    ...(size && {
      sizeText: item.sizeText!,
      sizeMin: size.min,
      sizeMax: size.max,
      sizeUnit: size.unit,
      ...(size.min === size.max && {
        unitPriceCents: Math.round((priceCents / size.min) * 100) / 100,
        unitBasis: size.unit,
      }),
    }),
  };
}

export interface ReceiptPrice {
  priceCents: number;
  priceBasis: string;
  promotionText?: string;
  promotionEffectiveCents?: number;
  promotion?: Promotion;
  sizeText?: string;
  sizeMin?: number;
  sizeMax?: number;
  sizeUnit?: string;
  unitPriceCents?: number;
  unitBasis?: string;
}

/**
 * Every product line of the receipt, matched or not, so nothing on it is lost.
 * Lines the shopper chose to skip stay out.
 */
export function receiptLines(items: ParsedReceipt["items"]) {
  const cents = (dollars: number | null | undefined) =>
    dollars == null || !Number.isFinite(dollars) ? undefined : Math.round(dollars * 100);
  return items
    .filter((item) => !item.skipped)
    .map((item) => ({
      text: item.rawText || item.productName,
      productName: item.matchedProduct?.name || item.productName,
      brand: item.matchedProduct?.brand || item.brand || undefined,
      upc: hasNoBarcode(item.matchedProduct?.upc) ? undefined : item.matchedProduct?.upc || undefined,
      quantity: Number.isFinite(item.quantity) ? item.quantity : undefined,
      unit: item.unit || undefined,
      unitPriceCents: cents(item.unitPrice),
      totalCents: cents(item.totalPrice),
      regularCents: cents(item.regularPrice),
      discountLabel: paidWithPoints(item) ? undefined : item.discountLabel || undefined,
      sizeText: item.sizeText || undefined,
      itemCode: item.itemCode || undefined,
      department: item.department || undefined,
      taxCode: item.taxCode || undefined,
    }));
}
