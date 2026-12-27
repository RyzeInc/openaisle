// app/api/ml/ocr-image/route.ts
//
// Shelf-label understanding via a vision model (see lib/ml/visionClient.ts).
// Reads a price-tag image and returns EVERY price form present on the tag:
// display price + basis, unit price + basis, size, promotions, variable-weight.
// This is the single price-reading path for all devices (desktop + iOS).

import { NextRequest, NextResponse } from "next/server";
import { SHELF_LABEL_SYSTEM_PROMPT } from "@/lib/scanner/shelfLabelPrompt";
import { normalizeLabel } from "@/lib/scanner/normalizeLabel";
import {
  readImageWithVision,
  activeVisionProvider,
  activeVisionModel,
} from "@/lib/ml/visionClient";
import { extractJson, splitDataUrl } from "@/lib/ml/modelJson";
import { readerFailed } from "@/lib/ml/readerFailed";
import { refuseIfOverused } from "@/lib/readerLimits";

export const maxDuration = 30; // seconds

export async function POST(request: NextRequest) {
  const refusal = await refuseIfOverused(request, "tag");
  if (refusal) return refusal;
  try {
    if (activeVisionProvider() === "none") {
      return NextResponse.json(
        { error: "No vision provider configured. Set ANTHROPIC_API_KEY or GROQ_API_KEY." },
        { status: 503 },
      );
    }

    const body = await request.json();
    const { imageBase64, productContext } = body;

    if (!imageBase64 || typeof imageBase64 !== "string") {
      return NextResponse.json({ error: "imageBase64 is required" }, { status: 400 });
    }

    const { data: rawBase64, mimeType } = splitDataUrl(imageBase64);

    let userText = "Read this shelf price tag and extract all price forms.";
    if (productContext?.name) {
      userText += ` The product is likely "${productContext.name}"${
        productContext.size ? ` (${productContext.size})` : ""
      }.`;
    }

    const upc = String(productContext?.upc ?? "").replace(/\D/g, "").slice(0, 14);
    if (upc) userText += ` The tag to read is the one with barcode ${upc}.`;

    // Provider chosen by which API key is set — Claude when available,
    // otherwise Groq. See lib/ml/visionClient.ts.
    const result = await readImageWithVision({
      systemPrompt: SHELF_LABEL_SYSTEM_PROMPT,
      userText,
      imageBase64: rawBase64,
      mimeType,
      maxTokens: 4096,
    });

    const latencyMs = result.latencyMs;

    if (!result.ok) {
      console.error(`[Shelf OCR] ${result.provider} error:`, result.status, result.error?.slice(0, 300));
      return readerFailed("tag", `${result.status ?? ""} ${result.error ?? ""}`);
    }

    const content = result.content;
    const parsed = extractJson(content);

    if (!parsed) {
      console.error("[Shelf OCR] Could not parse JSON from:", content.slice(0, 300));
      return readerFailed("tag", "answer wasn't usable");
    }

    const label = normalizeLabel(parsed);

    console.log(
      `[Shelf OCR] ${latencyMs}ms via ${result.provider}/${result.model} ` +
        `display=${label.displayPrice} basis=${label.displayBasis} ` +
        `unit=${label.unitPrice}/${label.unitBasis} promo=${label.promo?.text ?? "-"} conf=${label.confidence}`,
    );

    return NextResponse.json({
      success: true,
      label,
      // Backward-compatible flat fields (older callers).
      text: label.displayPrice != null ? `$${label.displayPrice}` : "",
      price: label.displayPrice != null ? String(label.displayPrice) : null,
      unitPrice: label.unitPrice != null ? String(label.unitPrice) : null,
      unitBasis: label.unitBasis,
      confidence: label.confidence,
      latencyMs,
      provider: result.provider,
      model: result.model,
      tokens: { prompt: result.promptTokens, completion: result.completionTokens },
    });
  } catch (err) {
    console.error("[Shelf OCR] Error:", err);
    return readerFailed("tag", String(err));
  }
}

export async function GET() {
  const provider = activeVisionProvider();
  return NextResponse.json({
    available: provider !== "none",
    provider,
    model: activeVisionModel(),
  });
}
