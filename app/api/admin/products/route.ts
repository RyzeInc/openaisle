import { api } from "@/convex/_generated/api";
import { requireAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";


export async function GET(request: Request) {
  const gate = await requireAdminRequest();
  if (!gate.ok) return gate.response;
  const { convex } = gate;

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
