/**
 * app/api/ml/save-scan/route.ts
 * 
 * API endpoint for saving low-confidence scans to the ML training pipeline
 * Captures all scans below 90% confidence and all failed scans for later analysis
 */

import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { refuseIfOverused } from "@/lib/readerLimits";

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

export async function POST(request: NextRequest) {
  const refusal = await refuseIfOverused(request, "training");
  if (refusal) return refusal;
  try {
    const body = await request.json();
    const {
      imageBase64,
      detectedPrice,
      detectedConfidence,
      userCorrected,
      modelVersion,
      timestamp,
      reason, // "low_confidence" or "failed_scan"
    } = body;

    // Validate required fields
    if (!imageBase64 || typeof detectedConfidence !== "number" || !modelVersion) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Log the scan being saved
    console.log(`[save-scan API] Saving ${reason} scan:`, {
      confidence: (detectedConfidence * 100).toFixed(1),
      price: detectedPrice,
      imageSize: imageBase64.length,
      reason,
    });

    // Call Convex action to save training data
    const result = await convex.action(api.training.recordScan, {
      imageBase64,
      detectedPrice: detectedPrice ?? undefined,
      detectedConfidence,
      correctedPrice: undefined, // Not corrected yet
      userCorrected: false,
      storeId: undefined,
      barcode: undefined,
      modelVersion,
    });

    return NextResponse.json({
      success: true,
      message: `${reason} scan saved for ML training`,
      id: result.id,
    });
  } catch (error) {
    console.error("[save-scan API] Error:", error);
    return NextResponse.json(
      { error: "Failed to save scan", details: String(error) },
      { status: 500 }
    );
  }
}
