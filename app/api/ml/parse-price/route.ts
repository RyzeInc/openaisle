// app/api/ml/parse-price/route.ts
//
// API endpoint for LLM-powered price parsing

import { NextRequest, NextResponse } from "next/server";
import { parsePriceWithLLM, isGroqAvailable } from "@/lib/ml/llmPriceParser";
import { refuseIfOverused } from "@/lib/readerLimits";

export async function POST(request: NextRequest) {
  const refusal = await refuseIfOverused(request, "tag");
  if (refusal) return refusal;
  try {
    // Check if Groq is configured
    if (!isGroqAvailable()) {
      return NextResponse.json(
        { error: "LLM not configured", fallback: true },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { ocrText, productContext } = body;

    if (!ocrText || typeof ocrText !== "string") {
      return NextResponse.json(
        { error: "ocrText is required" },
        { status: 400 }
      );
    }

    const result = await parsePriceWithLLM(ocrText, productContext);

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (err) {
    console.error("[API] parse-price error:", err);
    return NextResponse.json(
      { error: "Failed to parse price", details: String(err) },
      { status: 500 }
    );
  }
}

export async function GET() {
  // Health check - returns whether LLM is available
  return NextResponse.json({
    available: isGroqAvailable(),
    model: "llama-3.1-8b-instant",
    provider: "groq",
  });
}
