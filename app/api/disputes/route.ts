/**
 * app/api/disputes/route.ts
 * 
 * Price dispute management system
 * 
 * POST /api/disputes
 *   - Create a new price dispute when user reports a different price
 *   - Input: { observationId, challengerReason, challengerPrice }
 *   - Creates observationDisputes record linking challenged and challenger observations
 * 
 * GET /api/disputes?productId=X&storeId=Y
 *   - Query open disputes for a given product/store combination
 *   - Returns array of dispute details with prices and discrepancies
 */

import { NextRequest, NextResponse } from "next/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import type { Id, Doc } from "@/convex/_generated/dataModel";

// Initialize Convex HTTP client
const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

const IS_DEV = process.env.NODE_ENV === "development";

/**
 * POST /api/disputes
 * Create a new price dispute
 */
export async function POST(req: NextRequest) {
  if (IS_DEV) console.log("[disputes POST] Received request");

  try {
    const body = await req.json();
    const { observationId, challengerReason, challengerPrice } = body;

    // Validate required fields
    if (!observationId || challengerPrice === undefined) {
      if (IS_DEV) console.warn("[disputes POST] Missing required fields");
      return NextResponse.json(
        {
          success: false,
          error: "Missing required fields: observationId, challengerPrice",
        },
        { status: 400 }
      );
    }

    // Validate challengerPrice is a number and non-negative
    if (typeof challengerPrice !== "number" || challengerPrice < 0) {
      if (IS_DEV) console.warn("[disputes POST] Invalid challengerPrice");
      return NextResponse.json(
        {
          success: false,
          error: "challengerPrice must be a non-negative number",
        },
        { status: 400 }
      );
    }

    if (IS_DEV) {
      console.log("[disputes POST] Creating dispute:", {
        observationId,
        challengerPrice,
        reason: challengerReason,
      });
    }

    // Call Convex mutation to create dispute
    const result = await convex.mutation(api.disputes.createDispute, {
      observationId,
      challengerReason,
      challengerPrice,
    });

    if (IS_DEV) console.log("[disputes POST] Dispute created:", result);

    return NextResponse.json({
      success: true,
      disputeId: result.disputeId,
      status: result.status,
      message: result.message,
    });
  } catch (error) {
    console.error("[disputes POST] Error creating dispute:", error);

    // Check if error is a validation error from Convex
    const errorMessage = error instanceof Error ? error.message : String(error);
    const statusCode = errorMessage.includes("not found") ? 404 : 500;

    return NextResponse.json(
      {
        success: false,
        error:
          statusCode === 404
            ? "Observation not found"
            : "Failed to create dispute",
        details: IS_DEV ? errorMessage : undefined,
      },
      { status: statusCode }
    );
  }
}

/**
 * GET /api/disputes?productId=X&storeId=Y
 * Query open disputes for a product/store combination
 */
export async function GET(req: NextRequest) {
  if (IS_DEV) console.log("[disputes GET] Received request");

  try {
    const searchParams = req.nextUrl.searchParams;
    const productId = searchParams.get("productId");
    const storeId = searchParams.get("storeId");

    // Validate required query params
    if (!productId || !storeId) {
      if (IS_DEV)
        console.warn("[disputes GET] Missing required query params: productId, storeId");
      return NextResponse.json(
        {
          success: false,
          error: "Missing required query parameters: productId, storeId",
        },
        { status: 400 }
      );
    }

    if (IS_DEV) {
      console.log("[disputes GET] Querying disputes:", { productId, storeId });
    }

    // Call Convex query to fetch disputes
    const disputes = await convex.query(api.disputes.getDisputesByProductAndStore, {
      productId: productId as Id<"products">,
      storeId: storeId as Id<"stores">,
    });

    if (IS_DEV) console.log("[disputes GET] Found disputes:", disputes.length);

    return NextResponse.json({
      success: true,
      count: disputes.length,
      disputes,
    });
  } catch (error) {
    console.error("[disputes GET] Error fetching disputes:", error);

    const errorMessage = error instanceof Error ? error.message : String(error);

    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch disputes",
        details: IS_DEV ? errorMessage : undefined,
      },
      { status: 500 }
    );
  }
}
