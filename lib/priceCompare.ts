/**
 * The rules behind "cheapest, typical or high".
 *
 * Pure functions, so the public search, the landing page and the tests all
 * judge a price the same way. The charter (app/charter) promises two things
 * that are enforced here: old prices never get a verdict, and prices sold in
 * different units are never ranked against each other.
 */

import type { Promotion } from "./deal";
import { unitLabel } from "./units";

/** Past this age a price is shown as old and left out of verdicts. */
export const STALE_AFTER_DAYS = 30;

/** A price this far above the middle one is "high" rather than "typical". */
const HIGH_ABOVE_MEDIAN = 1.05;

const DAY_MS = 86_400_000;

export type PriceRow = {
  storeId: string;
  storeName: string;
  street?: string;
  priceCents: number;
  /** "each", "lb", "oz"… Absent means each. */
  priceBasis?: string;
  observedAt: number;
  /** A sale beside the regular price. Prices are ranked without it. */
  promotionText?: string;
  promotionEffectiveCents?: number;
  promotion?: Promotion;
};

export type Verdict = "cheapest" | "typical" | "high";

export type JudgedPrice = PriceRow & {
  basis: string;
  isStale: boolean;
  /** Null when there is nothing fair to compare against. */
  verdict: Verdict | null;
};

export type Comparison = {
  /** Ranked prices first, then other units, then old ones. */
  rows: JudgedPrice[];
  /** Set only when two stores have recent, unequal prices in the same unit. */
  best: JudgedPrice | null;
  worst: JudgedPrice | null;
  savingCents: number;
  /** Stores with a recent price in the unit being ranked. */
  rankedCount: number;
};

export function isStale(observedAt: number, now: number): boolean {
  return now - observedAt > STALE_AFTER_DAYS * DAY_MS;
}

function median(sorted: number[]): number {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** One row per store: the most recently seen price wins. */
function latestPerStore(rows: PriceRow[]): PriceRow[] {
  const latest = new Map<string, PriceRow>();
  for (const row of rows) {
    const seen = latest.get(row.storeId);
    if (!seen || row.observedAt > seen.observedAt) latest.set(row.storeId, row);
  }
  return [...latest.values()];
}

/** The unit most stores share. Ties go to "each". */
function primaryBasis(rows: { basis: string }[]): string {
  const counts = new Map<string, number>();
  for (const { basis } of rows) counts.set(basis, (counts.get(basis) ?? 0) + 1);

  let winner = "each";
  let most = counts.get("each") ?? 0;
  for (const [basis, count] of counts) {
    if (count > most) {
      winner = basis;
      most = count;
    }
  }
  return winner;
}

export function comparePrices(rows: PriceRow[], now: number): Comparison {
  const judged: JudgedPrice[] = latestPerStore(rows).map((row) => ({
    ...row,
    basis: row.priceBasis || "each",
    isStale: isStale(row.observedAt, now),
    verdict: null,
  }));

  const fresh = judged.filter((r) => !r.isStale);
  const basis = primaryBasis(fresh);
  const ranked = fresh
    .filter((r) => r.basis === basis)
    .sort((a, b) => a.priceCents - b.priceCents || b.observedAt - a.observedAt);
  const otherUnits = fresh
    .filter((r) => r.basis !== basis)
    .sort((a, b) => a.priceCents - b.priceCents);
  const old = judged.filter((r) => r.isStale).sort((a, b) => b.observedAt - a.observedAt);

  if (ranked.length >= 2) {
    const prices = ranked.map((r) => r.priceCents);
    const low = prices[0];
    const high = prices[prices.length - 1];
    const middle = median(prices);

    for (const row of ranked) {
      if (low === high) row.verdict = "typical";
      else if (row.priceCents === low) row.verdict = "cheapest";
      else if (row.priceCents > middle * HIGH_ABOVE_MEDIAN) row.verdict = "high";
      else row.verdict = "typical";
    }
  }

  const best = ranked[0] ?? null;
  const worst = ranked[ranked.length - 1] ?? null;
  const savingCents = best && worst ? worst.priceCents - best.priceCents : 0;

  return {
    rows: [...ranked, ...otherUnits, ...old],
    best: savingCents > 0 ? best : null,
    worst: savingCents > 0 ? worst : null,
    savingCents,
    rankedCount: ranked.length,
  };
}

export type ComparableProduct = {
  productId: string;
  name: string;
  rows: PriceRow[];
};

export type PriceGap = {
  productId: string;
  name: string;
  basis: string;
  low: JudgedPrice;
  high: JudgedPrice;
  gapCents: number;
};

/**
 * The widest gap between two stores for one product, counting only prices seen
 * in the last `withinDays` days. Returns null when no such pair exists.
 */
export function biggestGap(
  products: ComparableProduct[],
  now: number,
  withinDays = 7,
): PriceGap | null {
  let widest: PriceGap | null = null;

  for (const product of products) {
    const recent = product.rows.filter((r) => now - r.observedAt <= withinDays * DAY_MS);
    const { best, worst, savingCents } = comparePrices(recent, now);
    if (!best || !worst) continue;

    if (!widest || savingCents > widest.gapCents) {
      widest = {
        productId: product.productId,
        name: product.name,
        basis: best.basis,
        low: best,
        high: worst,
        gapCents: savingCents,
      };
    }
  }

  return widest;
}

export function formatPrice(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

/** "/lb" and friends; nothing for per-item prices. */
export function basisSuffix(basis?: string): string {
  return !basis || basis === "each" ? "" : `/${unitLabel(basis)}`;
}

export function timeAgo(observedAt: number, now: number): string {
  const days = Math.floor(Math.max(0, now - observedAt) / DAY_MS);
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  if (days < 365) return `${Math.floor(days / 30)} months ago`;
  return "over a year ago";
}

/**
 * The street part of a stored address, used to tell two branches of one chain
 * apart. Addresses come from OpenStreetMap as "number, unit, street, city…",
 * with any of those parts missing.
 */
export function streetLabel(address?: string): string | undefined {
  if (!address) return undefined;
  const parts = address.split(",").map((p) => p.trim());

  // Without a leading house number we can't tell a street from a city.
  if (parts.length < 2 || !/^\d/.test(parts[0])) return undefined;

  // A single part can also hold "123 Main Street".
  const inline = parts[0].match(/^\d[\d-]*\s+(.*[A-Za-z].*)$/);
  if (inline) return inline[1];

  return parts
    .slice(1)
    .find((p) => /[A-Za-z]/.test(p) && !/^\d/.test(p) && !/^(unit|suite|ste|bldg|building)\b/i.test(p));
}
