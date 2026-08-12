import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { requireAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";


export async function POST(request: Request) {
  const gate = await requireAdminRequest();
  if (!gate.ok) return gate.response;
  const { convex } = gate;

  try {
    const body = await request.json();
    const { action, productId, productIds, name, imageUrl } = body;

    switch (action) {
      case "updateName":
        if (!productId || !name) {
          return Response.json({ error: "Missing productId or name" }, { status: 400 });
        }
        await convex.mutation(api.adminQueries.updateProductName, {
          productId: productId as Id<"products">,
          name,
        });
        return Response.json({ success: true, message: "Name updated" });

      case "updateImage":
        if (!productId || !imageUrl) {
          return Response.json({ error: "Missing productId or imageUrl" }, { status: 400 });
        }
        await convex.mutation(api.adminQueries.updateProductImage, {
          productId: productId as Id<"products">,
          imageUrl,
        });
        return Response.json({ success: true, message: "Image updated" });

      case "delete":
        if (!productIds || !Array.isArray(productIds) || productIds.length === 0) {
          return Response.json({ error: "Missing or empty productIds array" }, { status: 400 });
        }
        console.log(`Deleting ${productIds.length} products:`, productIds);
        const result = await convex.mutation(api.adminQueries.deleteProducts, {
          productIds: productIds as Id<"products">[],
        });
        console.log(`Delete result:`, result);
        return Response.json({ success: true, ...result });

      default:
        return Response.json({ error: "Unknown action" }, { status: 400 });
    }
  } catch (error) {
    console.error("Product mutation error:", error);
    return Response.json({ error: "Failed to process request" }, { status: 500 });
  }
}
