// app/api/ml/scans/route.ts
//
// Endpoint to collect scan data for training
// Receives: detected prices + user corrections + images
// Stores in database for later model fine-tuning

import { NextRequest, NextResponse } from "next/server";

interface ScanSubmission {
  id: string;
  timestamp: number;
  imageBase64: string; // Base64-encoded image
  detectedPrice: string;
  detectedUnit: string | null;
  detectedBasis: string | null;
  correctedPrice?: string;
  correctedUnit?: string | null;
  correctedBasis?: string | null;
  storeId: string;
  confidence: number;
  modelVersion: string;
  metrics: {
    yoloLatency: number;
    ocrLatency: number;
    llavaLatency: number;
    totalLatency: number;
  };
  rawText?: string;
  needsReview: boolean;
  createdAt: number;
}

/**
 * POST /api/ml/scans
 * Collect scan data for training
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { records } = body as { records: ScanSubmission[] };

    if (!records || !Array.isArray(records)) {
      return NextResponse.json(
        { error: "Invalid request: records must be an array" },
        { status: 400 }
      );
    }

    // TODO: Integrate with Convex for persistent storage
    // For now, just log and return success
    console.log(`[ML API] Received ${records.length} scan records`);

    // Example structure for future Convex integration:
    // const mutation = await convex.mutation(api.ml.recordScans, {
    //   records: records.map(r => ({
    //     ...r,
    //     imageBase64: r.imageBase64, // Store securely
    //   }))
    // });

    // Record metrics
    const totalLatency = records.reduce((sum, r) => sum + r.metrics.totalLatency, 0) / records.length;
    const avgConfidence = records.reduce((sum, r) => sum + r.confidence, 0) / records.length;
    const correctedCount = records.filter((r) => r.correctedPrice).length;

    console.log("[ML API] Metrics:", {
      recordCount: records.length,
      avgLatency: Math.round(totalLatency),
      avgConfidence: Math.round(avgConfidence * 100),
      correctedCount,
      needsReview: records.filter((r) => r.needsReview).length,
    });

    // Store for batch processing later
    // In production: save to database for periodic training runs

    return NextResponse.json({
      success: true,
      recorded: records.length,
      message: "Scans recorded successfully",
    });
  } catch (err) {
    console.error("[ML API] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * GET /api/ml/scans
 * Get statistics about collected scans
 */
export async function GET(request: NextRequest) {
  // TODO: Query from database
  return NextResponse.json({
    total: 0,
    today: 0,
    needsReview: 0,
    modelVersion: "1.0.0",
    lastUpdate: new Date().toISOString(),
  });
}
