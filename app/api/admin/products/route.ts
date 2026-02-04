import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

export const dynamic = "force-dynamic";

const convex = new ConvexHttpClient(process.env.ADMIN_CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL!);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get("limit") || "100", 10);

    const products = await convex.query(api.adminQueries.getAllProducts, { limit });

    return Response.json({
      products,
      count: products.length,
    });
  } catch (error) {
    console.error("Failed to fetch products:", error);
    return Response.json({ error: "Failed to fetch products" }, { status: 500 });
  }
}
