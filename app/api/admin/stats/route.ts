/**
 * app/api/admin/stats/route.ts
 * 
 * Comprehensive stats endpoint for the admin dashboard
 */

import { NextRequest, NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { requireAdminRequest } from "@/lib/adminAuth";


// Disable caching for admin endpoints - always fetch fresh data
export const dynamic = "force-dynamic";

export async function GET(_req: NextRequest) {
  const gate = await requireAdminRequest();
  if (!gate.ok) return gate.response;
  const { convex } = gate;

  try {
    // Fetch comprehensive stats
    const stats = await convex.query(api.adminQueries.getFullStats, {});
    
    return NextResponse.json(stats);
  } catch (error) {
    console.error("Error fetching admin stats:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
