/**
 * app/api/training/record-scan/route.ts
 * 
 * HTTP endpoint for recording training data
 * Phone POSTs scan results here after user confirms/corrects
 */

import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

// Initialize Convex HTTP client
const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

const IS_DEV = process.env.NODE_ENV === "development";

export async function POST(req: NextRequest) {
  if (IS_DEV) console.log("[record-scan API] Received POST request");
  
  try {
    const body = await req.json();
    
    if (IS_DEV) {
      console.log("[record-scan API] Request body:", {
        hasImageBase64: !!body.imageBase64,
        imageSize: body.imageBase64?.length ?? 0,
        detectedPrice: body.detectedPrice,
        correctedPrice: body.correctedPrice,
        userCorrected: body.userCorrected,
        storeId: body.storeId,
        barcode: body.barcode,
      });
    }

    const {
      imageBase64,
      detectedPrice,
      detectedConfidence,
      correctedPrice,
      userCorrected,
      storeId,
      barcode,
    } = body;

    // Validate required fields
    if (!imageBase64 || typeof userCorrected !== "boolean") {
      if (IS_DEV) console.warn("[record-scan API] Missing required fields");
      return NextResponse.json(
        { error: "Missing required fields: imageBase64, userCorrected" },
        { status: 400 }
      );
    }

    if (IS_DEV) console.log("[record-scan API] Calling Convex action...");
    
    // Call Convex action via HTTP client
    const result = await convex.action(api.training.recordScan, {
      imageBase64,
      detectedPrice: detectedPrice ?? undefined,
      detectedConfidence: detectedConfidence ?? undefined,
      correctedPrice: correctedPrice ?? undefined,
      userCorrected,
      storeId: storeId ?? undefined,
      barcode: barcode ?? undefined,
      modelVersion: "v1.0",
    });

    if (IS_DEV) console.log("[record-scan API] Convex result:", result);

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("[record-scan API] Error recording training data:", error);
    return NextResponse.json(
      { error: "Internal server error", details: String(error) },
      { status: 500 }
    );
  }
}

/**
 * GET endpoint: Check training data status
 * Useful for monitoring
 */
export async function GET(_req: NextRequest) {
  try {
    const stats = await convex.query(api.trainingQueries.getStats, {});
    return NextResponse.json(stats);
  } catch (error) {
    console.error("Error fetching stats:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
