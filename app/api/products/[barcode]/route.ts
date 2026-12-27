import { ConvexHttpClient } from "convex/browser";
import { NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { listingToSave, lookupBarcodeOnline } from "@/lib/barcodeLookup";
import { normalizeBarcode } from "@/lib/barcodeUtils";
import { hasNoBarcode } from "@/lib/productNames";

/**
 * One product by barcode: our own database, then the public ones, then a name
 * a shopper gave it. `named` is "listed" or "shopper", which is less certain.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ barcode: string }> }) {
  const barcode = decodeURIComponent((await params).barcode);
  const byName = hasNoBarcode(barcode);
  if (!byName && !/^\d{8,14}$/.test(barcode)) {
    return NextResponse.json({ found: false, error: "Invalid barcode format" }, { status: 400 });
  }
  const upc = normalizeBarcode(barcode);

  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  const convex = url ? new ConvexHttpClient(url) : null;
  const ours = convex
    ? await convex.query(api.products.lookupByUpc, { upc }).catch((err) => {
        console.warn("[Product lookup] our database didn't answer:", err);
        return null;
      })
    : null;
  if (ours?.found && ours.product) {
    const { name, brand, sizeText, imageUrl, categories } = ours.product;
    return NextResponse.json({ found: true, named: ours.isPending ? "shopper" : "listed", product: { upc, name, brand, sizeText, imageUrl, categories } });
  }

  // One saved by name is only in our own database.
  const { product, error, source } = byName
    ? { product: undefined, error: undefined, source: "none" }
    : await lookupBarcodeOnline(barcode);
  if (product) {
    const { name, brand, sizeText, imageUrls, categories } = product;
    // Kept, so nobody has to ask again.
    await convex?.mutation(api.products.upsertFromOFF, listingToSave(product, source, upc)).catch((err) => {
      console.warn("[Product lookup] couldn't keep the listing:", err);
    });
    return NextResponse.json(
      { found: true, named: "listed", product: { upc, name, brand, sizeText, imageUrl: imageUrls.frontSmall ?? imageUrls.front, categories } },
    );
  }
  if (ours?.unverified) {
    return NextResponse.json({ found: true, named: "shopper", product: { upc, ...ours.unverified } });
  }
  return NextResponse.json({ found: false, error }, { status: error ? 502 : 404 });
}
