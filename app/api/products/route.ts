import { ConvexHttpClient } from "convex/browser";
import { NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";

/**
 * Products already in OpenAisle, by name: `/api/products?q=cat food`. More than
 * one `q` tries other wordings too. `chain` is where the receipt is from.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const chainKey = searchParams.get("chain")?.slice(0, 60) || undefined;
  const [query, ...also] = searchParams
    .getAll("q")
    .map((q) => q.trim().slice(0, 100))
    .filter(Boolean);
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!query || !url) return NextResponse.json({ products: [] });
  try {
    const found = await new ConvexHttpClient(url).query(api.products.findByName, { query, chainKey, ...(also.length && { also, limit: 20 }) });
    const products = found.map(({ byShopper, ...product }) => ({ ...product, nameFrom: byShopper ? "shopper" : undefined }));
    return NextResponse.json({ products });
  } catch (err) {
    console.warn("[Product search] our database didn't answer:", err);
    return NextResponse.json({ products: [], error: "Our database didn't answer" }, { status: 502 });
  }
}
