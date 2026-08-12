/**
 * app/api/admin/export-training/route.ts
 * 
 * Export training data as JSON for the Python training script
 * Supports downloading full dataset or just pending samples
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
    const includeUsed = searchParams.get("includeUsed") === "true";
    
    // Fetch full export data
    const exportData = await convex.query(api.adminQueries.exportAllTrainingData, {
      includeUsed,
    });
    
    const filename = includeUsed 
      ? `training-data-all-${new Date().toISOString().split('T')[0]}.json`
      : `training-data-pending-${new Date().toISOString().split('T')[0]}.json`;
    
    // Return as downloadable JSON
    return new NextResponse(JSON.stringify(exportData, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Error exporting training data:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
