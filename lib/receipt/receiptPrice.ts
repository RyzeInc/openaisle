import type { ReceiptItem } from "./types";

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

/**
 * What one unit cost, from a receipt line.
 *
 * A receipt line shows what was paid for all of them. Saving that as the price
 * of one makes "2 @ $3.50" look like a $7.00 item. A member price is kept
 * beside the regular one, because the next shopper may not get it. Lines that aren't a price for
 * a product (refunds, coupons) return null.
 */
export function receiptUnitPrice(
  item: Pick<ReceiptItem, "totalPrice" | "unitPrice" | "quantity" | "rawText"> &
    Partial<Pick<ReceiptItem, "unit" | "regularPrice" | "discountLabel">>,
): { priceCents: number; priceBasis: string; promotionText?: string; promotionEffectiveCents?: number } | null {
  const paid = item.totalPrice;
  if (!Number.isFinite(paid) || paid <= 0) return null;
  const total = isMemberPrice(item) ? item.regularPrice! : paid;

  const quantity = Number.isFinite(item.quantity) && item.quantity > 0 ? item.quantity : 1;
  // "SUGAR 4 LB" is a package size; "2.00 lb @ 0.59/lb" was weighed.
  const weighed =
    !!item.unit || !Number.isInteger(quantity) || /(\/|\bper)\s*(lb|kg)\b/i.test(item.rawText ?? "");
  const perUnit = weighed && item.unitPrice && item.unitPrice > 0 ? item.unitPrice : total / quantity;

  const priceCents = Math.round(perUnit * 100);
  const memberCents = Math.round((paid / quantity) * 100);

  return {
    priceCents,
    priceBasis: weighed ? item.unit || (/\bkg\b/i.test(item.rawText ?? "") ? "kg" : "lb") : "each",
    ...(isMemberPrice(item) && memberCents < priceCents
      ? { promotionText: item.discountLabel!, promotionEffectiveCents: memberCents }
      : {}),
  };
}
