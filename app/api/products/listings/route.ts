import { NextResponse, type NextRequest } from "next/server";
import { searchListingsOnline } from "@/lib/barcodeLookup";
import { refuseIfOverused } from "@/lib/readerLimits";

/** What shops sell, by name: `/api/products/listings?q=elf setting spray`. */
export async function GET(request: NextRequest) {
  const query = (new URL(request.url).searchParams.get("q") ?? "").trim().toLowerCase().slice(0, 100);
  if (query.length < 3) return NextResponse.json({ products: [] });
  const refusal = await refuseIfOverused(request, "listings");
  if (refusal) return refusal;
  try {
    const products = await searchListingsOnline(query);
    // Only 40 searches a day are free, so the same one isn't asked twice.
    return NextResponse.json({ products }, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=604800" } });
  } catch (err) {
    console.warn("[Listing search]", query, err);
    return NextResponse.json({ products: [], error: "The listing search didn't answer" }, { status: 502 });
  }
}
