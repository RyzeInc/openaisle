/**
 * Sales. One rule everywhere: `priceCents` is what one costs without the deal,
 * and `promotionEffectiveCents` is what one costs with it.
 */

import { isStale } from "./priceCompare";
import type { ShelfLabelData } from "./scanner/types";
import { unitLabel } from "./units";

/** The terms of a deal, saved with the price. Cents, like every saved price. */
export interface Promotion {
  /** multibuy | sale | bogo | coupon | price_drop | rollback | clearance */
  type?: string;
  /** "2 FOR $10.00": quantity 2, totalCents 1000. */
  quantity?: number;
  totalCents?: number;
  /** "SAVE 3.98 ON 2": savingsCents 398, savingsQuantity 2. */
  savingsCents?: number;
  savingsQuantity?: number;
  savingsUpTo?: boolean;
  buyQuantity?: number;
  getQuantity?: number;
  percentOff?: number;
  condition?: string;
  memberOnly?: boolean;
  /** Price per ounce (or other unit) with the deal. */
  unitPriceCents?: number;
  /** The old price on a "price drop" or rollback, where today's price is for everyone. */
  wasCents?: number;
  /** "YYYY-MM-DD" when the year was clear, otherwise as printed. */
  startsOn?: string;
  endsOn?: string;
}

export interface LabelPrices {
  /** One, without the deal. The deal price itself when no regular price is printed. */
  priceCents: number;
  /** One, with the deal. */
  dealCents?: number;
  /** The regular price is a guess: "SAVE UP TO" names the most, not this item's. */
  uncertain: boolean;
}

const cents = (dollars: number | null | undefined) =>
  dollars != null && Number.isFinite(dollars) && dollars > 0 ? Math.round(dollars * 100) : undefined;

/** Not a sale with an end: the store has lowered its price. */
const LOWERED = new Set(["price_drop", "rollback", "clearance"]);

/** Works out both prices from what a tag prints. Null when it prints neither. */
export function labelPrices(label: ShelfLabelData): LabelPrices | null {
  const { promo } = label;
  const display = cents(label.displayPrice);
  const was = cents(label.wasPrice);
  const savings = label.savingsAmount && label.savingsAmount > 0
    ? (label.savingsAmount * 100) / Math.max(1, label.savingsQuantity ?? 1)
    : undefined;

  if (promo?.type === "bogo") {
    // The savings on a "buy one, get one" are the price of the free one.
    const free = promo.percentOff == null || promo.percentOff >= 100;
    const guessed = display === undefined && was === undefined;
    const regular = display ?? was ?? (free && savings ? Math.round(savings) : undefined);
    if (regular === undefined) return null;
    const buy = promo.buyQuantity || 1;
    const get = promo.getQuantity || 1;
    const paid = buy + get * (1 - Math.min(100, promo.percentOff ?? 100) / 100);
    return {
      priceCents: regular,
      dealCents: Math.round((regular * paid) / (buy + get)),
      uncertain: guessed && !!label.savingsUpTo,
    };
  }

  if (display !== undefined && !promo?.quantity && LOWERED.has(label.tagType ?? "")) {
    return { priceCents: display, uncertain: false };
  }

  const multibuy =
    promo?.quantity && promo.quantity > 0 && promo.totalPrice ? (promo.totalPrice * 100) / promo.quantity : undefined;
  const promoEach = cents(promo?.effectiveEach) ?? (multibuy === undefined ? undefined : Math.round(multibuy));
  const onSale = was !== undefined || savings !== undefined || (promo?.type === "sale" && display !== undefined);
  const deal = promoEach ?? (onSale ? display : undefined);
  if (deal === undefined) return display === undefined ? null : { priceCents: display, uncertain: false };

  const higher = (price: number | undefined) => (price !== undefined && price > deal ? price : undefined);
  // Everyone pays the printed price when the deal is for members.
  const printed = promo?.memberOnly ? (higher(display) ?? higher(was)) : (higher(was) ?? higher(display));
  const added = savings === undefined ? undefined : Math.round((multibuy ?? deal) + savings);
  return {
    priceCents: printed ?? added ?? deal,
    dealCents: deal,
    uncertain: printed === undefined && added !== undefined && !!label.savingsUpTo,
  };
}

/** Tags print "0102", "02/13/25" or an ISO date. */
export function readTagDate(text: string | null | undefined, now = Date.now()): string | undefined {
  const value = text?.trim();
  if (!value) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;

  const iso = (year: number, month: string, day: string) => {
    const date = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
    return Number.isNaN(Date.parse(date)) ? undefined : date;
  };
  const full = value.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/);
  if (full) return iso(full[3].length === 2 ? 2000 + Number(full[3]) : Number(full[3]), full[1], full[2]) ?? value;

  // No year: a tag on the shelf started its price recently, so take the latest one.
  const short = value.match(/^(\d{2})\/?(\d{2})$/);
  if (!short) return value;
  const year = new Date(now).getUTCFullYear();
  const soon = now + 2 * 86_400_000;
  const thisYear = iso(year, short[1], short[2]);
  if (!thisYear) return value;
  return Date.parse(thisYear) <= soon ? thisYear : iso(year - 1, short[1], short[2]);
}

/** The deal's terms, without anything the tag didn't print. */
export function labelPromotion(label: ShelfLabelData, now = Date.now()): Promotion | undefined {
  const { promo } = label;
  const prices = labelPrices(label);
  const lowered = LOWERED.has(label.tagType ?? "") && prices?.dealCents === undefined;
  if (!promo && !lowered && prices?.dealCents === undefined) return undefined;
  const promotion: Promotion = {
    type: promo?.type ?? (lowered ? label.tagType! : "sale"),
    wasCents: lowered ? cents(label.wasPrice) : undefined,
    quantity: promo?.quantity ?? undefined,
    totalCents: cents(promo?.totalPrice),
    savingsCents: cents(label.savingsAmount),
    savingsQuantity: label.savingsQuantity ?? undefined,
    savingsUpTo: label.savingsUpTo || undefined,
    buyQuantity: promo?.buyQuantity ?? undefined,
    getQuantity: promo?.getQuantity ?? undefined,
    percentOff: promo?.percentOff ?? undefined,
    condition: promo?.condition ?? undefined,
    memberOnly: promo?.memberOnly || undefined,
    startsOn: readTagDate(label.adStartDate, now),
    endsOn: readTagDate(label.priceValidUntil, now),
  };
  return JSON.parse(JSON.stringify(promotion)); // Drops the undefined ones.
}

/** The deal in a few words, for the badge beside a price. */
export function labelDealText(label: ShelfLabelData): string | undefined {
  const { promo } = label;
  const total = cents(promo?.totalPrice);
  if (promo?.text) {
    if (promo.quantity && total && !promo.text.includes("$")) return `${promo.quantity} for $${(total / 100).toFixed(2)}`;
    return promo.text.replace(/\s*of equal or lesser price\.?/i, "");
  }
  const promotion = labelPromotion(label);
  if (!promotion) return undefined;
  if (promotion.quantity && total) return `${promotion.quantity} for $${(total / 100).toFixed(2)}`;
  if (promotion.type === "bogo") return "Buy one, get one";
  return label.badges?.find((badge) => /drop|rollback|clearance|sale/i.test(badge)) ?? "On sale";
}

export interface PricedWithDeal {
  priceCents?: number | null;
  priceBasis?: string | null;
  promotionText?: string | null;
  promotionEffectiveCents?: number | null;
  promotion?: Promotion | null;
  observedAt?: number | null;
}

/** What to show beside the regular price, or null when there is no live deal. */
export function describeDeal(price: PricedWithDeal, now = Date.now()): { text: string; cents?: number; wasCents?: number } | null {
  const { promotionText, promotionEffectiveCents: deal, promotion } = price;
  const endsOn = promotion?.endsOn;
  if (!promotionText && !deal) return null;
  if (endsOn && !Number.isNaN(Date.parse(endsOn))) {
    // Good through the whole last day, wherever the shopper is.
    if (Date.parse(endsOn) + 36 * 3_600_000 < now) return null;
  } else if (price.observedAt && isStale(price.observedAt, now)) {
    return null; // Sales rarely outlast a month.
  }
  const lower = deal && price.priceCents && deal < price.priceCents ? deal : undefined;
  return { text: promotionText || "On sale", cents: lower, wasCents: promotion?.wasCents };
}

/** "$5.00 each" or "$2.50/lb". */
export function formatDealPrice(dealCents: number, basis?: string | null): string {
  const amount = `$${(dealCents / 100).toFixed(2)}`;
  return !basis || basis === "each" ? `${amount} each` : `${amount}/${unitLabel(basis)}`;
}
