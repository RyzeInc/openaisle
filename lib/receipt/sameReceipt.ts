/**
 * Whether two receipts are the same piece of paper. Used by the database, so
 * keep it free of anything that needs a browser.
 */

export interface ReceiptIdentity {
  chainKey?: string;
  receiptDate?: number;
  receiptTime?: string;
  totalCents?: number;
  transactionId?: string;
  printedReceiptNumber?: string;
  receiptBarcode?: string;
}

const plain = (text?: string) => text?.replace(/[^a-z0-9]/gi, "").toLowerCase() || undefined;

/** One missing isn't a difference: a smudge may have hidden it. */
const differs = <T,>(a: T | undefined, b: T | undefined) => a !== undefined && b !== undefined && a !== b;
const matches = <T,>(a: T | undefined, b: T | undefined) => a !== undefined && a === b;

export function isSameReceipt(a: ReceiptIdentity, b: ReceiptIdentity): boolean {
  if (!a.receiptDate || !b.receiptDate || differs(a.chainKey, b.chainKey)) return false;
  // Two trips can cost the same, but not to the cent in the same quarter hour.
  const minutesApart = Math.abs(a.receiptDate - b.receiptDate) / 60_000;
  if (minutesApart > 24 * 60) return false;
  const numbered =
    matches(plain(a.receiptBarcode), plain(b.receiptBarcode)) ||
    ((matches(plain(a.transactionId), plain(b.transactionId)) || matches(plain(a.printedReceiptNumber), plain(b.printedReceiptNumber))) &&
      !differs(a.totalCents, b.totalCents));
  // Without a printed time all that's left to go by is the day.
  const closeEnough = a.receiptTime && b.receiptTime ? 15 : 13 * 60;
  return numbered || (matches(a.totalCents, b.totalCents) && minutesApart <= closeEnough);
}
