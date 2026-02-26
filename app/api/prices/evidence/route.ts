/**
 * app/api/prices/evidence/route.ts
 * 
 * Evidence photo retrieval for price observations.
 * 
 * GET /api/prices/evidence?observationId=X
 *   Retrieve evidence photo URL for an observation
 *   Response: { success, photoUrl, storageId, uploadedAt, observationId }
 */

import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

// Initialize Convex HTTP client
const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

const IS_DEV = process.env.NODE_ENV === "development";

/**
 * POST handler: Stub for MVP - returns generateUploadUrl guidance
 */
export async function POST(req: NextRequest) {
  if (IS_DEV) console.log("[evidence API] Received POST request");
  
  return NextResponse.json({
    success: true,
    message: "Evidence upload flow requires client-side file handling",
  }, { status: 200 });
}

/**
 * GET handler: Retrieve evidence photo URL for a price observation
 * 
 * Expected query:
 *   - observationId (string): ID of the priceObservation
 * 
 * Returns:
 *   - 200: { success: true, photoUrl, storageId, uploadedAt, observationId }
 *   - 400: Missing observationId
 *   - 404: Observation not found or no evidence photo
 *   - 500: Storage or database error
 */
export async function GET(req: NextRequest) {
  if (IS_DEV) console.log("[evidence API] Received GET request");

  try {
    const { searchParams } = new URL(req.url);
    const observationId = searchParams.get("observationId");

    if (!observationId) {
      if (IS_DEV) console.warn("[evidence API] Missing observationId query param");
      return NextResponse.json(
        { error: "Missing observationId query parameter" },
        { status: 400 }
      );
    }

    if (IS_DEV) console.log("[evidence API] Fetching evidence for:", observationId);

    // Call Convex query
    const result = await convex.query(api.priceEvidence.getEvidencePhoto, {
      observationId: observationId as any, // Type will be validated by Convex
    });

    if (IS_DEV) console.log("[evidence API] Fetch successful");

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    const errorMessage = String(error);

    // Check for specific error patterns
    if (
      errorMessage.includes("Price observation not found") ||
      errorMessage.includes("not found")
    ) {
      console.error("[evidence API] Observation not found or no evidence");
      return NextResponse.json(
        { error: "Observation not found or no evidence photo available" },
        { status: 404 }
      );
    }

    if (errorMessage.includes("Storage") || errorMessage.includes("URL")) {
      console.error("[evidence API] Storage error:", error);
      return NextResponse.json(
        { error: "Failed to retrieve photo URL", details: errorMessage },
        { status: 500 }
      );
    }

    // Generic error
    console.error("[evidence API] Error retrieving evidence:", error);
    return NextResponse.json(
      { error: "Internal server error", details: errorMessage },
      { status: 500 }
    );
  }
}
