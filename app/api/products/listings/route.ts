import { NextResponse } from "next/server";
import { searchListingsOnline } from "@/lib/barcodeLookup";

/** What shops sell, by name: `/api/products/listings?q=elf setting spray`. */
export async function GET(request: Request) {
  const query = (new URL(request.url).searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 100);
  if (query.length < 3) return NextResponse.json({ products: [] });
  try {
    const products = await searchListingsOnline(query);
    // Only 40 searches a day are free, so the same one isn't asked twice.
    return NextResponse.json({ products }, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=604800" } });
  } catch (err) {
    console.warn("[Listing search]", query, err);
    return NextResponse.json({ products: [], error: "The listing search didn't answer" }, { status: 502 });
  }
}
