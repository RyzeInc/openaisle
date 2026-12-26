import { ConvexHttpClient } from "convex/browser";
import { NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";

/** Products already in OpenAisle, by name: `/api/products?q=cat food`. */
export async function GET(request: Request) {
  const query = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  const url = process.env.NEXT_PUBLIC_CONVEX_URL;
  if (!query || !url) return NextResponse.json({ products: [] });
  try {
    const found = await new ConvexHttpClient(url).query(api.products.findByName, { query });
    const products = found.map(({ byShopper, ...product }) => ({ ...product, nameFrom: byShopper ? "shopper" : undefined }));
    return NextResponse.json({ products });
  } catch (err) {
    console.warn("[Product search] our database didn't answer:", err);
    return NextResponse.json({ products: [], error: "Our database didn't answer" }, { status: 502 });
  }
}
