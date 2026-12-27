// app/api/ml/scans/route.ts
//
// Endpoint to collect scan data for training
// Receives: detected prices + user corrections + images
// Persists to Convex (trainingScans) for later model fine-tuning.

import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { parsePriceToCents } from "@/lib/priceBasisInference";
import { refuseIfOverused } from "@/lib/readerLimits";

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

const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

/** Parse a display price string (e.g. "$3.99") to a dollar amount, or undefined. */
function priceToDollars(raw: string | undefined): number | undefined {
  const cents = parsePriceToCents(raw);
  return cents == null ? undefined : cents / 100;
}

/**
 * POST /api/ml/scans
 * Collect scan data for training and persist it to Convex.
 */
export async function POST(request: NextRequest) {
  const refusal = await refuseIfOverused(request, "training");
  if (refusal) return refusal;
  try {
    const body = await request.json();
    const { records } = body as { records: ScanSubmission[] };

    if (!records || !Array.isArray(records)) {
      return NextResponse.json(
        { error: "Invalid request: records must be an array" },
        { status: 400 }
      );
    }

    if (records.length === 0) {
      return NextResponse.json({ success: true, recorded: 0, cached: 0, failed: 0 });
    }

    if (!convexUrl) {
      // Fail loudly rather than silently dropping training data.
      return NextResponse.json(
        { error: "Convex is not configured (NEXT_PUBLIC_CONVEX_URL missing)" },
        { status: 503 }
      );
    }

    const convex = new ConvexHttpClient(convexUrl);

    // Persist each record via the existing training action (dedupes by image hash).
    const results = await Promise.allSettled(
      records.map((r) =>
        convex.action(api.training.recordScan, {
          imageBase64: r.imageBase64,
          detectedPrice: priceToDollars(r.detectedPrice),
          detectedConfidence: r.confidence,
          correctedPrice: priceToDollars(r.correctedPrice),
          userCorrected: Boolean(r.correctedPrice),
          storeId: r.storeId || undefined,
          modelVersion: r.modelVersion,
        })
      )
    );

    let recorded = 0;
    let cached = 0;
    let failed = 0;
    for (const res of results) {
      if (res.status === "fulfilled") {
        if (res.value.cached) cached++;
        else recorded++;
      } else {
        failed++;
        console.error("[ML API] Failed to record scan:", res.reason);
      }
    }

    console.log("[ML API] Persisted scan batch:", { recorded, cached, failed });

    return NextResponse.json({
      success: failed === 0,
      recorded,
      cached,
      failed,
      message: `Recorded ${recorded} scan(s)${cached ? `, ${cached} duplicate(s) skipped` : ""}`,
    });
  } catch (err) {
    console.error("[ML API] Error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * GET /api/ml/scans
 * Real statistics about collected training scans.
 */
export async function GET() {
  try {
    if (!convexUrl) {
      return NextResponse.json(
        { error: "Convex is not configured (NEXT_PUBLIC_CONVEX_URL missing)" },
        { status: 503 }
      );
    }

    const convex = new ConvexHttpClient(convexUrl);
    const stats = await convex.query(api.trainingQueries.getStats, {});

    return NextResponse.json({
      total: stats.totalScans,
      corrections: stats.totalCorrections,
      pending: stats.pendingScans,
      needsReview: stats.pendingCorrections,
      readyForTraining: stats.readyForTraining,
      lastUpdate: stats.lastScanTime
        ? new Date(stats.lastScanTime).toISOString()
        : null,
    });
  } catch (err) {
    console.error("[ML API] Stats error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
