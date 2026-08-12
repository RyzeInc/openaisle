/**
 * app/api/admin/activity/route.ts
 * 
 * Get daily activity data for charts
 */

import { NextRequest, NextResponse } from "next/server";
import { api } from "@/convex/_generated/api";
import { requireAdminRequest } from "@/lib/adminAuth";


// Disable caching for admin endpoints - always fetch fresh data
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const gate = await requireAdminRequest();
  if (!gate.ok) return gate.response;
  const { convex } = gate;

  try {
    const { searchParams } = new URL(req.url);
    const days = parseInt(searchParams.get("days") ?? "30");
    
    const activity = await convex.query(api.adminQueries.getDailyActivity, { days });
    
    return NextResponse.json({ 
      activity,
      days,
    });
  } catch (error) {
    console.error("Error fetching activity:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
