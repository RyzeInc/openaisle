/**
 * app/api/prices/confidence/route.ts
 * 
 * GET /api/prices/confidence?productId=X&storeId=Y
 * 
 * Returns detailed confidence scoring for a product-store price pair:
 * - Consensus price from getPriceConsensus
 * - Confidence breakdown (photos, corroborations, freshness, rep scores)
 * - Human-readable confidence message
 * - Observation count and last updated timestamp
 */

import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";

const convex = new ConvexHttpClient(process.env.ADMIN_CONVEX_URL || process.env.NEXT_PUBLIC_CONVEX_URL!);

// Disable caching - always fetch fresh price consensus
export const dynamic = "force-dynamic";

interface ConfidenceResponse {
  success: boolean;
  product?: {
    id: string;
    upc: string;
    name: string;
  };
  store?: {
    id: string;
    name: string;
  };
  price?: number; // cents
  confidence?: number; // 0-1
  reasonCounts?: {
    photoVerified: number;
    corroborations: number;
    fresh: boolean;
    highRepObservers: number;
  };
  message?: string;
  observationCount?: number;
  lastUpdated?: number; // epoch ms
  error?: string;
}

/**
 * GET handler for price confidence scoring
 * 
 * Query params:
 * - productId: Convex ID of product
 * - storeId: Convex ID of store
 * 
 * Returns: ConfidenceResponse with success flag, price, confidence metrics
 */
export async function GET(req: NextRequest): Promise<NextResponse<ConfidenceResponse>> {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("productId");
    const storeId = searchParams.get("storeId");

    // Validate required parameters
    if (!productId || !storeId) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing required parameters: productId and storeId",
        },
        { status: 400 }
      );
    }

    // Call getPriceConsensus from Convex
    const result = await convex.query(api.priceConsensus.getPriceConsensus, {
      productId: productId as any, // Convex will validate ID format
      storeId: storeId as any, // Convex will validate ID format
    });

    // Handle Convex query errors
    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || "Failed to calculate price consensus",
        },
        { status: 404 }
      );
    }

    // Build response with all confidence details
    const response: ConfidenceResponse = {
      success: true,
      product: result.product,
      store: result.store,
      price: result.price,
      confidence: result.consensusScore, // Map consensusScore -> confidence for API clarity
      reasonCounts: result.reasonCounts,
      message: result.message,
      observationCount: result.observationCount,
      lastUpdated: result.lastUpdated,
    };

    return NextResponse.json(response);
  } catch (error) {
    console.error("Error fetching price confidence:", error);

    // Handle Convex client errors gracefully
    const errorMessage =
      error instanceof Error ? error.message : "Internal server error";

    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
      },
      { status: 500 }
    );
  }
}
