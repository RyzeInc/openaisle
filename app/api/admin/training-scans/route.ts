/**
 * app/api/admin/training-scans/route.ts
 * 
 * API endpoint to fetch recent training scans for the admin dashboard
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
    const limit = parseInt(searchParams.get("limit") ?? "50");
    const pendingOnly = searchParams.get("pendingOnly") === "true";
    
    // Fetch ALL training scans, not just pending
    const scans = await convex.query(api.adminQueries.getRecentTrainingScans, { 
      limit,
      correctionsOnly: false,
    });
    
    // Return without the imageBase64 (too large for list view)
    const sanitizedScans = scans.map((scan: any) => ({
      _id: scan._id,
      detectedPrice: scan.detectedPrice,
      correctedPrice: scan.correctedPrice,
      userCorrected: scan.userCorrected,
      barcode: scan.barcode,
      storeId: scan.storeId,
      timestamp: scan.timestamp,
      modelVersion: scan.modelVersion,
      detectedConfidence: scan.detectedConfidence,
      usedForTraining: scan.usedForTraining,
    }));

    // Sort by timestamp descending (most recent first)
    sanitizedScans.sort((a: any, b: any) => b.timestamp - a.timestamp);

    return NextResponse.json({ 
      scans: sanitizedScans,
      total: sanitizedScans.length,
    });
  } catch (error) {
    console.error("Error fetching training scans:", error);
    return NextResponse.json(
      { error: "Internal server error", scans: [] },
      { status: 500 }
    );
  }
}
