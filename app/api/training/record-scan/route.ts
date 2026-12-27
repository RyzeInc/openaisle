/**
 * app/api/training/record-scan/route.ts
 * 
 * HTTP endpoint for recording training data
 * Phone POSTs scan results here after user confirms/corrects
 */

import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { uploadImageToDrive, isDriveConfigured } from "@/lib/googleDrive";
import type { ImageCategory } from "@/lib/googleDrive";
import { refuseIfOverused } from "@/lib/readerLimits";

// Initialize Convex HTTP client
const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

const IS_DEV = process.env.NODE_ENV === "development";

export async function POST(req: NextRequest) {
  const refusal = await refuseIfOverused(req, "training");
  if (refusal) return refusal;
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
      // Full structured label (ShelfLabelData) — the real training target
      label,
      correctedLabel,
      correctedFields,
      scanType,
      provider,
      latencyMs,
      imageWidth,
      imageHeight,
    } = body;

    // Validate required fields
    if (!imageBase64 || typeof userCorrected !== "boolean") {
      if (IS_DEV) console.warn("[record-scan API] Missing required fields");
      return NextResponse.json(
        { error: "Missing required fields: imageBase64, userCorrected" },
        { status: 400 }
      );
    }

    // ── Upload image to Google Drive (if configured) ──────────────────
    let driveFileId: string | undefined;
    let driveUrl: string | undefined;
    let driveViewLink: string | undefined;
    const imageCategory: ImageCategory = body.imageCategory === "receipt" ? "receipt" : "price-tag";

    if (isDriveConfigured()) {
      if (IS_DEV) console.log("[record-scan API] Uploading to Google Drive...");
      try {
        const driveResult = await uploadImageToDrive(imageBase64, imageCategory, {
          barcode,
          storeId,
          price: correctedPrice ?? detectedPrice,
          timestamp: Date.now(),
        });

        if (driveResult) {
          driveFileId = driveResult.fileId;
          driveUrl = driveResult.webContentLink;
          driveViewLink = driveResult.webViewLink;
          if (IS_DEV) console.log("[record-scan API] ✅ Drive upload success:", driveResult.fileId);
        }
      } catch (driveErr) {
        // Non-fatal — we still save to Convex as fallback
        console.error("[record-scan API] Drive upload failed (continuing with Convex):", driveErr);
      }
    } else {
      if (IS_DEV) console.log("[record-scan API] Google Drive not configured, storing base64 in Convex only");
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
      // Drive fields (undefined if Drive not configured or upload failed)
      driveFileId,
      driveUrl,
      driveViewLink,
      imageCategory,
      // Structured label — serialized here so Convex stores a stable string
      labelJson: label ? JSON.stringify(label) : undefined,
      correctedLabelJson: correctedLabel ? JSON.stringify(correctedLabel) : undefined,
      correctedFields: Array.isArray(correctedFields) ? correctedFields : undefined,
      scanType: typeof scanType === "string" ? scanType : undefined,
      provider: typeof provider === "string" ? provider : undefined,
      latencyMs: typeof latencyMs === "number" ? latencyMs : undefined,
      imageWidth: typeof imageWidth === "number" ? imageWidth : undefined,
      imageHeight: typeof imageHeight === "number" ? imageHeight : undefined,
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
