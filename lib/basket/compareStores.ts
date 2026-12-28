/**
 * Totals one basket at every store.
 *
 * The same promises as the price search (lib/priceCompare): an old price never
 * wins, and different amounts are never ranked as if they were the same. A
 * store that's missing prices looks cheap only because something isn't counted,
 * so it never beats a complete one.
 */

import { isStale } from "../priceCompare";
import { convertUnit, unitLabel } from "../units";
import type { Promotion } from "../deal";
import { readAmount, type Amount } from "./wanted";

/** A price tag at one store. */
export interface Tag {
  priceCents: number;
  priceBasis?: string;
  unitPriceCents?: number;
  unitBasis?: string;
  sizeMin?: number;
  sizeMax?: number;
  sizeUnit?: string;
  observedAt: number;
}

/** One line of the basket at one store. */
export interface Offer {
  storeId: string;
  productId: string;
  productName: string;
  brand?: string;
  sizeText?: string;
  imageUrl?: string;
  priceCents: number;
  priceBasis: string;
  observedAt: number;
  promotionText?: string;
  promotionEffectiveCents?: number;
  promotion?: Promotion;
  /** What one of this line costs here, for the amount being compared. */
  costCents: number;
  /** False when the amount is a guess, or far from the one compared. */
  sameAmount: boolean;
}

/** What the package holds, from the tag, the unit price or the product itself. */
function packageAmount(tag: Tag, product: { name?: string; sizeText?: string }, unit?: string): Amount | null {
  const usable = (a: Amount | null) => (a && a.size > 0 && (!unit || convertUnit(1, a.unit, unit) !== null) ? a : null);
  return (
    usable(tag.sizeMin && tag.sizeUnit ? { size: (tag.sizeMin + (tag.sizeMax ?? tag.sizeMin)) / 2, unit: tag.sizeUnit } : null) ??
    usable(readAmount(product.sizeText, unit)) ??
    usable(readAmount(product.name, unit)) ??
    usable(tag.unitPriceCents && tag.unitBasis ? { size: tag.priceCents / tag.unitPriceCents, unit: tag.unitBasis } : null)
  );
}

/**
 * How much of one exact product to compare. A package is a package, so nothing
 * to work out, unless some store sells it by weight.
 */
export function amountForProduct(product: { name?: string; sizeText?: string }, tags: Tag[], weight?: number): Amount | undefined {
  const byUnit = tags.find((tag) => tag.priceBasis && tag.priceBasis !== "each")?.priceBasis;
  if (!byUnit) return undefined;
  if (weight) return { size: weight, unit: byUnit };
  return packageAmount({ priceCents: 0, observedAt: 0 }, product, byUnit) ?? { size: 1, unit: byUnit };
}

/**
 * The cost of `amount` at this tag's price. 18 eggs for $4.50 is $3.00 a dozen.
 * Without an amount, the cost of one package. Null when it can't be compared,
 * like a price per pound for something counted.
 */
export function costOf(
  tag: Tag,
  product: { name?: string; sizeText?: string },
  amount?: Amount,
): { costCents: number; sameAmount: boolean } | null {
  const basis = tag.priceBasis || "each";
  if (basis !== "each") {
    const wanted = amount ?? { size: 1, unit: basis };
    const units = convertUnit(wanted.size, wanted.unit, basis);
    return units === null ? null : { costCents: Math.round(tag.priceCents * units), sameAmount: true };
  }
  if (!amount) return { costCents: tag.priceCents, sameAmount: true };
  const holds = packageAmount(tag, product, amount.unit);
  if (amount.unit === "each" && !holds) {
    // One of them, unless it's a bag: "Lemons, 2 lb" isn't the price of a lemon.
    const weighs = packageAmount(tag, product, "lb");
    const bag = /\bbags?\b/i.test(product.name ?? "") || (!!weighs && convertUnit(weighs.size, weighs.unit, "lb")! >= 1);
    return { costCents: tag.priceCents, sameAmount: !bag };
  }
  if (!holds) return { costCents: tag.priceCents, sameAmount: false };
  const share = amount.size / convertUnit(holds.size, holds.unit, amount.unit)!;
  // A 20 lb sack makes 2 lb of rice look cheap, but nobody sells it that way.
  return { costCents: Math.round(tag.priceCents * share), sameAmount: share >= 0.5 && share <= 2 };
}

/** The one to buy when several products at a store would do. */
export function pickOffer<T extends Pick<Offer, "costCents" | "sameAmount" | "observedAt">>(offers: T[], now: number): T | null {
  const rank = (o: T) => (isStale(o.observedAt, now) ? 2 : 0) + (o.sameAmount ? 0 : 1);
  return [...offers].sort((a, b) => rank(a) - rank(b) || a.costCents - b.costCents)[0] ?? null;
}

export interface CompareLine {
  id: string;
  quantity: number;
  offers: Offer[];
}

export interface StoreBasket {
  storeId: string;
  totalCents: number;
  itemCount: number;
  pricedCount: number;
  oldCount: number;
  /** Priced, but for an amount that's unknown or very different. */
  otherAmountCount: number;
  /** Against the first store, counting only items both have a fair price for. */
  versusFirst?: { items: number; deltaCents: number };
}

export interface StoreComparison {
  /** Most complete first, then cheapest. */
  stores: StoreBasket[];
  /** Set when two or more stores have a fair, recent price for everything. */
  best: StoreBasket | null;
  savingCents: number;
}

const isFair = (offer: Offer, now: number) => offer.sameAmount && !isStale(offer.observedAt, now);

export function compareStores(lines: CompareLine[], now: number): StoreComparison {
  const byStore = new Map<string, Map<string, Offer>>();
  for (const line of lines) {
    for (const offer of line.offers) {
      if (!byStore.has(offer.storeId)) byStore.set(offer.storeId, new Map());
      byStore.get(offer.storeId)!.set(line.id, offer);
    }
  }

  const stores: StoreBasket[] = [...byStore].map(([storeId, offers]) => {
    const basket: StoreBasket = { storeId, totalCents: 0, itemCount: lines.length, pricedCount: offers.size, oldCount: 0, otherAmountCount: 0 };
    for (const line of lines) {
      const offer = offers.get(line.id);
      if (!offer) continue;
      basket.totalCents += offer.costCents * line.quantity;
      if (isStale(offer.observedAt, now)) basket.oldCount++;
      else if (!offer.sameAmount) basket.otherAmountCount++;
    }
    return basket;
  });

  const doubts = (s: StoreBasket) => s.itemCount - s.pricedCount + s.oldCount + s.otherAmountCount;
  stores.sort((a, b) => doubts(a) - doubts(b) || b.pricedCount - a.pricedCount || a.totalCents - b.totalCents);

  const [first, ...others] = stores;
  for (const store of others) {
    let items = 0;
    let deltaCents = 0;
    for (const line of lines) {
      const here = byStore.get(store.storeId)!.get(line.id);
      const there = byStore.get(first.storeId)!.get(line.id);
      if (!here || !there || !isFair(here, now) || !isFair(there, now)) continue;
      items++;
      deltaCents += (here.costCents - there.costCents) * line.quantity;
    }
    if (items > 0) store.versusFirst = { items, deltaCents };
  }

  const complete = stores.filter((s) => doubts(s) === 0);
  const savingCents = complete.length > 1 ? complete[complete.length - 1].totalCents - complete[0].totalCents : 0;
  return { stores, best: savingCents > 0 ? complete[0] : null, savingCents };
}

/** "$4.50 for 18 ct": what the tag says, when that isn't the cost shown. */
export function tagText(offer: Offer): string {
  const price = `$${(offer.priceCents / 100).toFixed(2)}`;
  if (offer.priceBasis !== "each") return `${price}/${unitLabel(offer.priceBasis)}`;
  return offer.sizeText ? `${price} for ${offer.sizeText}` : `${price} each`;
}
