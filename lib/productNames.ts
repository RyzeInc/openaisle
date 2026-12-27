/**
 * Products known only by name. Receipts rarely print a barcode, and loose
 * produce has none, so a price can be saved under the product's name and brand
 * until someone scans it. The stand-in goes where the barcode would.
 */

const PREFIX = "name:";

/** "e.l.f." and "E. L.F." are "elf", the way receipts and shoppers write it. */
export function joinInitials(text: string): string {
  return text.replace(/\b(?:\p{L}\.\s?){2,}/gu, (initials) => `${initials.replace(/[.\s]/g, "")} `);
}

const slug = (text = "") =>
  joinInitials(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}.]+/gu, "-")
    .replace(/^[-.]+|[-.]+$/g, "");

/** The same name, brand and size always give the same stand-in. */
export function nameKey(product: { name: string; brand?: string; sizeText?: string }): string {
  return PREFIX + [product.brand, product.name, product.sizeText].map(slug).join("/");
}

/** True when `upc` is a stand-in and not a real barcode. */
export function hasNoBarcode(upc: string | null | undefined): boolean {
  return !!upc?.startsWith(PREFIX);
}
