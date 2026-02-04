/**
 * app/api/admin/images/route.ts
 * 
 * Get image stats and list of products with images
 */

import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

const convex = new ConvexHttpClient(process.env.ADMIN_CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL!);

// Disable caching for admin endpoints - always fetch fresh data
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const limit = parseInt(searchParams.get("limit") ?? "50");
    const source = searchParams.get("source") ?? undefined;
    
    // Get image stats
    const imageStats = await convex.query(api.adminQueries.getImageStats, {});
    
    // Get products with images
    const products = await convex.query(api.adminQueries.getProductsWithImages, { 
      limit,
      source,
    });
    
    return NextResponse.json({ 
      stats: imageStats,
      products,
      total: products.length,
    });
  } catch (error) {
    console.error("Error fetching images:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
