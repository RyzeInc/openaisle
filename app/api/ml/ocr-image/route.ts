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

export const maxDuration = 30; // seconds

/** Strip a reasoning model's <think>…</think> trace, then extract the JSON object. */
function extractJson(content: string): Record<string, unknown> | null {
  const cleaned = content.replace(/<think>[\s\S]*?<\/think>/g, "").trim();

  // Direct parse
  try {
    return JSON.parse(cleaned);
  } catch {
    // ignore
  }
  // Fenced code block
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenced) {
    try {
      return JSON.parse(fenced[1].trim());
    } catch {
      // ignore
    }
  }
  // First balanced-looking object
  const obj = cleaned.match(/\{[\s\S]*\}/);
  if (obj) {
    try {
      return JSON.parse(obj[0]);
    } catch {
      // ignore
    }
  }
  return null;
}

export async function POST(request: NextRequest) {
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

    // Strip a data URL prefix if present, detect mime.
    let mimeType = "image/jpeg";
    let rawBase64 = imageBase64;
    if (rawBase64.includes(",")) {
      const parts = rawBase64.split(",");
      const mimeMatch = parts[0].match(/data:([^;]+)/);
      if (mimeMatch) mimeType = mimeMatch[1];
      rawBase64 = parts[1];
    }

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
      return NextResponse.json(
        { error: "Vision LLM error", status: result.status, details: result.error?.slice(0, 500) },
        { status: result.status ?? 500 },
      );
    }

    const content = result.content;
    const parsed = extractJson(content);

    if (!parsed) {
      console.error("[Shelf OCR] Could not parse JSON from:", content.slice(0, 300));
      return NextResponse.json(
        { error: "Could not parse label", raw: content.slice(0, 500) },
        { status: 502 },
      );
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
    return NextResponse.json({ error: "OCR failed", details: String(err) }, { status: 500 });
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
