/** Whether a receipt is from the store that was picked before scanning it. */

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

export type StoreCheck =
  | { status: "fits" }
  | {
      status: "differs";
      /** The same chain, but another of its stores. */
      sameChain: boolean;
      /** What the receipt calls itself. */
      receiptStore: string;
      /** Our stores it could be from, likeliest first. */
      candidates: KnownStore[];
      /** The first candidate is this very store, going by its address. */
      certain: boolean;
    };

const chainName = (store: KnownStore) => (store.chainName && store.chainName !== "Unknown" ? store.chainName : store.name);
const plain = (key: string) => key.replace(/-/g, "");

/** "Pete's Corner" and "PETE'S CORNER MARKET" are one store. */
function sameChain(a: string, b: string): boolean {
  const [short, long] = [plain(a), plain(b)].sort((x, y) => x.length - y.length);
  return short.length >= 3 ? long.startsWith(short) : short === long;
}

const isOfChain = (store: KnownStore, key: string) => sameChain(toChainKey(chainName(store)), key) || sameChain(toChainKey(store.name), key);
const streetNumber = (address?: string | null) => address?.match(/^\s*(\d+)/)?.[1];
const digits = (number?: string | null) => number?.replace(/\D/g, "").replace(/^0+/, "") || undefined;

type Place = Pick<ReceiptMetadata, "storeAddress" | "storeNumber" | "zipCode">;

/** Null when there's nothing to go by. */
function isThisStore(store: KnownStore, receipt: Place): boolean | null {
  const [a, b] = [digits(store.storeNumber), digits(receipt.storeNumber)];
  if (a && b) return a === b;
  const [x, y] = [streetNumber(store.address), streetNumber(receipt.storeAddress)];
  return x && y ? x === y : null;
}

export function checkReceiptStore(receipt: Place & Pick<ReceiptMetadata, "storeName">, selected: KnownStore | null, stores: KnownStore[]): StoreCheck {
  // Without a name on it, what they picked is all there is.
  if (!receipt.storeName || !selected) return { status: "fits" };
  const key = toChainKey(receipt.storeName);
  const chainFits = isOfChain(selected, key);
  if (chainFits && isThisStore(selected, receipt) !== false) return { status: "fits" };

  const likely = (store: KnownStore) => (isThisStore(store, receipt) ? 2 : 0) + (store.zipCode && store.zipCode === receipt.zipCode?.slice(0, 5) ? 1 : 0);
  const candidates = stores
    .filter((s) => s.id !== selected.id && isOfChain(s, key))
    .sort((a, b) => likely(b) - likely(a));
  return {
    status: "differs",
    sameChain: chainFits,
    receiptStore: receipt.storeName,
    candidates,
    certain: !!candidates[0] && isThisStore(candidates[0], receipt) === true,
  };
}
