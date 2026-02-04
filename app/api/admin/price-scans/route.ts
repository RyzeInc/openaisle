/**
 * app/api/admin/price-scans/route.ts
 * 
 * Get recent price scans with product and store info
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
    
    const scans = await convex.query(api.adminQueries.getRecentPriceScans, { limit });
    
    return NextResponse.json({ scans, total: scans.length });
  } catch (error) {
    console.error("Error fetching price scans:", error);
    return NextResponse.json(
      { error: "Internal server error", scans: [] },
      { status: 500 }
    );
  }
}
