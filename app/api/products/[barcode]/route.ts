import { ConvexHttpClient } from "convex/browser";
import { NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { lookupBarcodeOnline, type BarcodeLookup } from "@/lib/barcodeLookup";
import { normalizeBarcode } from "@/lib/barcodeUtils";
import { hasNoBarcode } from "@/lib/productNames";
import { reportFromServer } from "@/lib/reportFromServer";

/**
 * One product by barcode: our own database, and only when it's new to us the
 * public ones. Whatever they say is kept, so it's never asked again. `named` is
 * "listed" or "shopper", which is less certain.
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
  let oursFailed = false;
  const ours = await convex?.query(api.products.lookupByUpc, { upc }).catch((err) => {
    console.warn("[Product lookup] our database didn't answer:", err);
    oursFailed = true;
    return null;
  });
  if (ours?.found && ours.product) {
    const { name, brand, sizeText, imageUrl, categories } = ours.product;
    return NextResponse.json({ found: true, named: ours.byShopper ? "shopper" : "listed", product: { upc, name, brand, sizeText, imageUrl, categories } });
  }

  // One saved by name is only in our own database.
  let outside: BarcodeLookup = { found: false, source: "none" };
  if (!byName) {
    // Our database asks them and keeps the answer. If it can't, ask from here.
    outside = (await convex?.action(api.offApi.lookupBarcode, { barcode }).catch(() => null)) ?? (await lookupBarcodeOnline(barcode));
  }
  if (outside.product) {
    const { name, brand, sizeText, imageUrls, categories } = outside.product;
    return NextResponse.json(
      { found: true, named: "listed", product: { upc, name, brand, sizeText, imageUrl: imageUrls.frontSmall ?? imageUrls.front, categories } },
    );
  }
  const error = outside.error ?? (oursFailed ? "Our database didn't answer" : undefined);
  if (error) await reportFromServer("lookup-failed", "barcode", `${upc}: ${error}`);
  return NextResponse.json({ found: false, error }, { status: error ? 502 : 404 });
}
