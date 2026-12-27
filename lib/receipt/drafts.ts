/**
 * Receipts that aren't finished yet, kept on this phone. Closing the app or
 * losing signal halfway through one doesn't lose the work.
 */

import type { ParsedReceipt } from "./types";

export interface ReceiptDraft {
  id: string;
  savedAt: number;
  /** The store the shopper settled on. Otherwise the receipt says. */
  storeId?: string;
  /** For the card that offers to finish it. */
  storeName?: string;
  /** Taken, but not read yet. */
  image?: string;
  receipt?: ParsedReceipt;
  reviewed: string[];
  /** Kept before stores came off the receipt: `storeId` only counts with this. */
  storeKept?: boolean;
  /** They chose to finish it another time, so it doesn't open by itself. */
  later?: boolean;
}

const KEEP_MS = 14 * 86_400_000;
const MAX_KEPT = 5;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("openaisle", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("receipts", { keyPath: "id" });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("Storage is busy"));
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction("receipts", mode);
      const request = work(tx.objectStore("receipts"));
      tx.oncomplete = () => resolve(request.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

/** Without what's still being sent: that stops when the app closes. */
export function readyToKeep(receipt: ParsedReceipt): ParsedReceipt {
  return {
    ...receipt,
    items: receipt.items.map((item) => (item.photo && !item.photo.storageId ? { ...item, photo: undefined } : item)),
  };
}

const LATER_KEY = "oa_receipts_later";

function putAsideIds(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(LATER_KEY) ?? "[]");
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/**
 * Notes at once whether a receipt waits for later. Saving the receipt itself
 * takes a moment, and the app may close before that's done.
 */
export function notePutAside(id: string, later: boolean) {
  const others = putAsideIds().filter((other) => other !== id);
  try {
    localStorage.setItem(LATER_KEY, JSON.stringify(later ? [id, ...others].slice(0, MAX_KEPT) : others));
  } catch {
    // The saved receipt says so too, a moment later.
  }
}

/** Saves one after another, so an older version can't land on a newer one. */
let queue: Promise<unknown> = Promise.resolve();

/** Newest first. Old ones are dropped. Empty when this phone can't keep any. */
export async function listDrafts(now = Date.now()): Promise<ReceiptDraft[]> {
  try {
    await queue; // One that was just saved or thrown away.
    const all = await run<ReceiptDraft[]>("readonly", (store) => store.getAll());
    const sorted = all.sort((a, b) => b.savedAt - a.savedAt);
    const kept = sorted.filter((d) => now - d.savedAt < KEEP_MS).slice(0, MAX_KEPT);
    for (const old of sorted.filter((d) => !kept.includes(d))) await dropDraft(old.id);
    const aside = putAsideIds();
    return kept.map((d) => (aside.includes(d.id) ? { ...d, later: true } : d));
  } catch {
    return [];
  }
}

const inTurn = (work: () => Promise<unknown>): Promise<void> => {
  const next = queue.then(work).then(
    () => {},
    (err) => console.warn("[Drafts]", err),
  );
  queue = next;
  return next;
};

export const keepDraft = (draft: ReceiptDraft) =>
  inTurn(() => run("readwrite", (store) => store.put({ ...draft, receipt: draft.receipt && readyToKeep(draft.receipt) })));

export const dropDraft = (id: string) => {
  notePutAside(id, false);
  return inTurn(() => run("readwrite", (store) => store.delete(id)));
};
