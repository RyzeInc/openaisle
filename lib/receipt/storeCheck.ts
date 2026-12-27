/** Which store a receipt is from, going by what's printed on it. */

import { toChainKey } from "./shorthandNormalizer";
import type { ReceiptMetadata } from "./types";

export interface KnownStore {
  id: string;
  name: string;
  chainName?: string;
  address?: string;
  storeNumber?: string;
  zipCode?: string;
}

export interface ReceiptStore {
  /** What the receipt calls itself. */
  printed: string | null;
  /** The store it's from, as far as we can tell. */
  store: KnownStore | null;
  /** The number or address on the receipt is that store's. Otherwise, ask. */
  certain: boolean;
  /** Our stores of that chain, likeliest first. */
  candidates: KnownStore[];
}

export const chainOf = (store: KnownStore) => (store.chainName && store.chainName !== "Unknown" ? store.chainName : store.name);
const plain = (key: string) => key.replace(/-/g, "");

/** "Pete's Corner" and "PETE'S CORNER MARKET" are one store. */
export function sameChain(a: string, b: string): boolean {
  const [short, long] = [plain(a), plain(b)].sort((x, y) => x.length - y.length);
  return short.length >= 3 ? long.startsWith(short) : short === long;
}

const isOfChain = (store: KnownStore, key: string) => sameChain(toChainKey(chainOf(store)), key) || sameChain(toChainKey(store.name), key);
const streetNumber = (address?: string | null) => address?.match(/^\s*(\d+)/)?.[1];
/** Only at the end: a street number can have five digits, too. */
const zip = (text?: string | null) => text?.match(/\b(\d{5})(?:-\d{4})?\s*$/)?.[1];
const digits = (number?: string | null) => number?.replace(/\D/g, "").replace(/^0+/, "") || undefined;

type Place = Pick<ReceiptMetadata, "storeAddress" | "storeNumber" | "zipCode">;

/** Null when there's nothing to go by. */
function isThisStore(store: KnownStore, receipt: Place): boolean | null {
  const [a, b] = [digits(store.storeNumber), digits(receipt.storeNumber)];
  if (a && b) return a === b;
  const [x, y] = [streetNumber(store.address), streetNumber(receipt.storeAddress)];
  if (!x || !y) return null;
  const [here, there] = [zip(store.zipCode || store.address), zip(receipt.zipCode || receipt.storeAddress)];
  return x === y && (!here || !there || here === there);
}

/** @param likelyId Where they are, or shopped last. Only settles a tie. */
export function findReceiptStore(receipt: Place & Pick<ReceiptMetadata, "storeName">, stores: KnownStore[], likelyId?: string | null): ReceiptStore {
  const printed = receipt.storeName?.trim() || null;
  const key = printed && toChainKey(printed);
  const zipCode = zip(receipt.zipCode || receipt.storeAddress);
  const inZip = (store: KnownStore) => !!zipCode && zip(store.zipCode || store.address) === zipCode;

  // Without a name, only the street number and the zip code together will do.
  const ofChain = stores.filter((s) => (key ? isOfChain(s, key) : inZip(s) && isThisStore(s, receipt) === true));
  const likely = (store: KnownStore) => (isThisStore(store, receipt) ? 4 : 0) + (inZip(store) ? 2 : 0) + (store.id === likelyId ? 1 : 0);
  const candidates = [...ofChain].sort((a, b) => likely(b) - likely(a));

  const same = candidates.filter((s) => isThisStore(s, receipt) === true);
  if (same.length === 1) return { printed, store: same[0], certain: true, candidates };

  // Not one the receipt rules out, and not a pick at random.
  const possible = candidates.filter((s) => isThisStore(s, receipt) !== false);
  const [best, next] = possible;
  const store = best && (!next || likely(best) > likely(next)) ? best : null;
  return { printed, store, certain: false, candidates };
}
