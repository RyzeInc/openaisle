/**
 * app/api/admin/delete/route.ts
 * 
 * Delete data from the database
 * Types: priceScans, trainingScans, images, products
 */

import { NextRequest, NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { requireAdminRequest } from "@/lib/adminAuth";


// Disable caching for admin endpoints - always fresh
export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest) {
  const gate = await requireAdminRequest();
  if (!gate.ok) return gate.response;
  const { convex } = gate;

  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");
    const id = searchParams.get("id");

    if (!type) {
      return NextResponse.json(
        { error: "Missing type parameter" },
        { status: 400 }
      );
    }

    let result: any;

    switch (type) {
      case "priceScans":
        // Delete all price scans
        result = await convex.mutation(api.adminQueries.deleteAllPriceScans, {});
        break;

      case "trainingScans":
        // Delete all training scans
        result = await convex.mutation(api.adminQueries.deleteAllTrainingScans, {});
        break;

      case "images":
        // Clear image data (reset product images)
        result = await convex.mutation(api.adminQueries.deleteAllImages, {});
        break;

      case "products":
        // Delete all products
        result = await convex.mutation(api.adminQueries.deleteAllProducts, {});
        break;

      default:
        return NextResponse.json(
          { error: `Unknown type: ${type}` },
          { status: 400 }
        );
    }

    return NextResponse.json({ 
      success: true, 
      message: `Deleted ${type}`,
      result 
    });
  } catch (error) {
    console.error("Error deleting data:", error);
    return NextResponse.json(
      { error: "Internal server error", details: String(error) },
      { status: 500 }
    );
  }
}
