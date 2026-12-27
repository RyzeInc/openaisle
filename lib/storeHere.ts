/** Which store the shopper is standing in, going by the phone's location. */

import { calculateDistance } from "./geo";

export interface PlacedStore {
  id: string;
  name: string;
  chainName?: string;
  address?: string;
  lat?: number;
  lng?: number;
}

export interface Fix {
  lat: number;
  lng: number;
  /** How far off it may be, in meters. */
  accuracy: number;
}

export type Here =
  | { status: "at"; storeId: string }
  /** Close to these, nearest first, but it can't tell which. */
  | { status: "unsure"; nearby: string[] }
  | { status: "away" };

/** From the middle of a big store to its far wall, and some. */
const IN_STORE_M = 200;
/** Indoors, phones are often this far off. Beyond it, the answer is a guess. */
const GOOD_FIX_M = 100;
/** A store next door has to be at least this much farther. */
const CLEAR_LEAD_M = 60;
const METERS_PER_MILE = 1609.34;

export function findStoreHere(fix: Fix, stores: PlacedStore[]): Here {
  const near = stores
    .flatMap((s) =>
      s.lat === undefined || s.lng === undefined ? [] : [{ id: s.id, away: calculateDistance(fix.lat, fix.lng, s.lat, s.lng) * METERS_PER_MILE }],
    )
    .filter((s) => s.away <= IN_STORE_M + fix.accuracy)
    .sort((a, b) => a.away - b.away);
  if (near.length === 0) return { status: "away" };

  const [first, second] = near;
  const clear = !second || second.away - first.away >= Math.max(CLEAR_LEAD_M, fix.accuracy);
  if (fix.accuracy <= GOOD_FIX_M && first.away <= IN_STORE_M && clear) return { status: "at", storeId: first.id };
  return { status: "unsure", nearby: near.map((s) => s.id) };
}

export interface Choice {
  storeId: string;
  at: number;
  /** Where the phone thought they were, which they said was wrong. */
  over?: string;
}

/** After this, they may well be somewhere else. */
export const CHOICE_LASTS_MS = 2 * 3_600_000;
/** How long a store the phone was certain of outlives a weak signal inside it. */
export const SEEN_LASTS_MS = 45 * 60_000;

/**
 * The store a price would go to. Only a `sure` one is used without asking: the
 * phone says they're in it, or they said so themselves a little while ago.
 */
export function decideStore({ choice, here, seen, last, now }: {
  choice: Choice | null;
  here: Here | null;
  /** The last store the phone was certain of. */
  seen: { storeId: string; at: number } | null;
  /** The store of an earlier visit. */
  last: string | null;
  now: number;
}): { storeId: string | null; sure: boolean } {
  const at = here?.status === "at" ? here.storeId : null;
  const movedOn = !!choice && !!at && at !== choice.storeId && at !== choice.over;
  if (choice && !movedOn && now - choice.at < CHOICE_LASTS_MS) return { storeId: choice.storeId, sure: true };
  if (at) return { storeId: at, sure: true };
  const nearby = here?.status === "unsure" ? here.nearby : [];
  const stillThere = !here || (seen && nearby.includes(seen.storeId));
  if (seen && stillThere && now - seen.at < SEEN_LASTS_MS) return { storeId: seen.storeId, sure: true };
  return { storeId: last && (!nearby.length || nearby.includes(last)) ? last : nearby[0] ?? null, sure: false };
}

/** "West Tharpe Street", to tell one Publix from another. */
export function storeStreet(address?: string): string | undefined {
  const parts = address?.split(",").map((p) => p.trim()) ?? [];
  const street = parts.find((p) => p && !/^[\d-]+$/.test(p) && !/^(unit|suite|ste|#)\b/i.test(p));
  return street?.replace(/^\d[\d-]*\s+/, "") || undefined;
}

export const storeName = (store: Pick<PlacedStore, "name" | "chainName">) =>
  store.chainName && store.chainName !== "Unknown" ? store.chainName : store.name;
