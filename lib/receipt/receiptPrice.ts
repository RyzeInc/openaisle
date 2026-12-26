import type { ReceiptItem } from "./types";

/**
 * What one unit cost, from a receipt line.
 *
 * A receipt line shows what was paid for all of them. Saving that as the price
 * of one makes "2 @ $3.50" look like a $7.00 item. Lines that aren't a price
 * for a product (refunds, coupons) return null.
 */
export function receiptUnitPrice(
  item: Pick<ReceiptItem, "totalPrice" | "unitPrice" | "quantity" | "rawText">,
): { priceCents: number; priceBasis: string } | null {
  const total = item.totalPrice;
  if (!Number.isFinite(total) || total <= 0) return null;

  const quantity = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 1;
  // "SUGAR 4 LB" is a package size; "2.00 lb @ 0.59/lb" was weighed.
  const weighed = !Number.isInteger(quantity) || /(\/|\bper)\s*(lb|kg)\b/i.test(item.rawText ?? "");
  const perUnit = weighed && item.unitPrice && item.unitPrice > 0 ? item.unitPrice : total / quantity;

  return {
    priceCents: Math.round(perUnit * 100),
    priceBasis: weighed ? (/\bkg\b/i.test(item.rawText ?? "") ? "kg" : "lb") : "each",
  };
}
