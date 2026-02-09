import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

/**
 * Receipt Training API
 * Records receipt images and extracted data for ML model improvement
 * 
 * Called from: lib/training/recordReceiptTraining.ts
 * Stored in: Convex trainingScans table with imageCategory="receipt"
 * 
 * Flow:
 * 1. Receipt image captured/uploaded
 * 2. LLM extracts products, prices, totals, etc.
 * 3. User corrects if needed
 * 4. Both image and data sent here
 * 5. Stored for training receipt parsing models
 */

const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
const IS_DEV = process.env.NODE_ENV === "development";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      imageBase64,
      extractedData,
      correctedData,
      userCorrected,
      storeId,
      userId,
      modelVersion,
    } = body;

    if (!imageBase64 || !extractedData || !modelVersion) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing required fields: imageBase64, extractedData, modelVersion",
        },
        { status: 400 }
      );
    }

    if (IS_DEV) {
      console.log("[record-receipt API] Recording receipt training data", {
        hasImage: !!imageBase64,
        lineItems: extractedData.lineItems?.length || 0,
        userCorrected,
        storeId,
      });
    }

    try {
      // Call Convex action via HTTP client
      const result = await convex.action(api.training.recordReceipt, {
        imageBase64,
        extractedData,
        correctedData,
        userCorrected: userCorrected || false,
        storeId,
        userId,
        modelVersion,
      });

      if (IS_DEV) console.log("[record-receipt API] ✅ Success:", result.id);

      return NextResponse.json({
        success: true,
        id: result.id,
        cached: result.cached,
        message: result.message,
      });
    } catch (convexError) {
      console.error("[record-receipt API] Convex error:", convexError);
      return NextResponse.json(
        {
          success: false,
          error: "Failed to store receipt training data in database",
          details: convexError instanceof Error ? convexError.message : String(convexError),
        },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error("[record-receipt API] Error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
