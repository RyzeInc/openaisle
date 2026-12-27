/**
 * Prices from shelf tags that haven't reached our database yet. Kept on this
 * phone and sent again later, because stores are where the signal is worst.
 */

import type { FunctionArgs } from "convex/server";
import type { api } from "@/convex/_generated/api";
import { withTimeout, TimeoutError } from "./withTimeout";

export type ShelfPrice = FunctionArgs<typeof api.scans.confirmShelfScan>;
type Send = (price: ShelfPrice) => Promise<unknown>;
export type SendResult = "saved" | "waiting" | "refused";

const KEY = "oa_prices_waiting";
const MAX_WAITING = 100;
const SEND_MS = 12_000;

const load = (): ShelfPrice[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
};
const store = (waiting: ShelfPrice[]): boolean => {
  try {
    if (waiting.length) localStorage.setItem(KEY, JSON.stringify(waiting.slice(-MAX_WAITING)));
    else localStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
};
const forget = (price: ShelfPrice) => store(load().filter((p) => p.saveId !== price.saveId));

export const pricesWaiting = () => load().length;

async function sendOne(send: Send, price: ShelfPrice): Promise<SendResult> {
  try {
    await withTimeout(send(price), SEND_MS);
    forget(price);
    return "saved";
  } catch (err) {
    // No answer says nothing about the price. Its `saveId` makes a repeat safe.
    if (err instanceof TimeoutError || !navigator.onLine) return "waiting";
    console.error("[Prices] our database refused a price:", err);
    forget(price);
    return "refused";
  }
}

/** Keeps it on the phone first, then sends it. */
export function savePrice(send: Send, price: Omit<ShelfPrice, "saveId">): Promise<SendResult> {
  const kept = { ...price, saveId: crypto.randomUUID() };
  store([...load(), kept]);
  return sendOne(send, kept);
}

let sending: Promise<number> | null = null;
/** Sends what's waiting. Returns how many got there. Stops at the first silence. */
export function sendWaitingPrices(send: Send): Promise<number> {
  sending ??= (async () => {
    let saved = 0;
    for (const price of load()) {
      const result = await sendOne(send, price);
      if (result === "waiting") break;
      if (result === "saved") saved++;
    }
    return saved;
  })().finally(() => {
    sending = null;
  });
  return sending;
}
