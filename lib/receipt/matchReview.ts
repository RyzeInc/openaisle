// lib/receipt/matchReview.ts
//
// The second look. Once the shopper has been through a receipt, the reader
// compares every match with the photo again, before any price is saved.

import type { ReceiptItem } from "./types";

export interface MatchCheckLine {
  /** Position in the list, from 1. Easier for the reader to repeat than an id. */
  n: number;
  line: string;
  readAs: string;
  brand: string | null;
  quantity: number;
  unit: string | null;
  pricePaid: number;
  product: { name: string; brand: string | null; size: string | null };
  /** The shopper scanned the package itself. */
  scanned: boolean;
}

export interface MatchCheck {
  itemId: string;
  /** What was checked, so a later change isn't mistaken for it. */
  key: string;
  verdict: "right" | "unsure" | "wrong";
  reason: string;
}

/** Changes whenever the match or the price does. */
export function matchKey(item: ReceiptItem): string {
  return [item.matchedProduct?.upc, item.matchedProduct?.name, item.totalPrice, item.quantity].join("|");
}

/** Matches that would be saved but haven't had a second look yet. */
export function uncheckedMatches(items: ReceiptItem[]): ReceiptItem[] {
  return items.filter((i) => !i.skipped && i.matchedProduct && i.checkedKey !== matchKey(i));
}

function toLine(item: ReceiptItem, index: number): MatchCheckLine {
  return {
    n: index + 1,
    line: item.rawText,
    readAs: item.productName,
    brand: item.brand ?? null,
    quantity: item.quantity,
    unit: item.unit ?? null,
    pricePaid: item.totalPrice,
    product: {
      name: item.matchedProduct!.name,
      brand: item.matchedProduct!.brand ?? null,
      size: item.matchedProduct!.sizeText ?? null,
    },
    scanned: !!item.scannedBarcode,
  };
}

/**
 * Returns a verdict for each item the reader answered for. One it skipped is
 * left out, so the caller can tell it hasn't been checked. Throws if the
 * reader couldn't be reached.
 */
export async function checkMatches(
  items: ReceiptItem[],
  imageBase64: string,
  storeName?: string | null,
): Promise<MatchCheck[]> {
  const response = await fetch("/api/receipt/check-matches", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageBase64, storeName, lines: items.map(toLine) }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) throw new Error(`Match check answered ${response.status}`);
  const { checks } = await response.json();

  return items.flatMap((item, index) => {
    const found = (checks as Array<Record<string, unknown>>).find((c) => Number(c?.n) === index + 1);
    const verdict = found?.verdict;
    if (verdict !== "right" && verdict !== "unsure" && verdict !== "wrong") return [];
    const reason = typeof found?.reason === "string" ? found.reason.trim() : "";
    return [{ itemId: item.id, key: matchKey(item), verdict, reason }];
  });
}
