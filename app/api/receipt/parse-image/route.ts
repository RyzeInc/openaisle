// app/api/receipt/parse-image/route.ts
//
// Server-side receipt parsing using Groq Vision LLM.
// Sends the receipt IMAGE directly to a vision model — no separate OCR step.
// This replaces the broken PaddleOCR → text → LLM pipeline.

import { NextRequest, NextResponse } from "next/server";

// Allow larger request bodies for base64 receipt images (App Router style)
export const maxDuration = 30; // seconds

// Vision model that can read images natively
const VISION_MODEL = "meta-llama/llama-4-maverick-17b-128e-instruct";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

// ─── Strict schema prompt ───────────────────────────────────────────
// Same schema as /api/receipt/parse but the model reads from the image directly.
const RECEIPT_VISION_SYSTEM_PROMPT = `You are a receipt parser. You will be shown an image of a retail receipt. Read every line of text in the image carefully, then extract structured JSON.

Return EXACTLY this JSON schema — no extra keys, no markdown, no commentary:

{
  "storeName": string | null,
  "storeAddress": string | null,
  "receiptDate": "YYYY-MM-DD" | null,
  "receiptTime": "HH:MM" | null,
  "items": [
    {
      "lineText": "<the text as printed on the receipt line>",
      "productName": "<human-readable product name>",
      "barcode": "<UPC/EAN barcode if visible on receipt, null otherwise>",
      "quantity": <number, default 1>,
      "unitPrice": <number | null>,
      "totalPrice": <number>,
      "confidence": <0.0–1.0>,
      "isPromotion": <boolean>,
      "searchQuery": "<query to search a grocery product database>"
    }
  ],
  "subtotal": number | null,
  "taxTotal": number | null,
  "total": number | null,
  "warnings": ["<any issues>"]
}

Rules:
1. Read the ENTIRE receipt image carefully. Do not skip any product lines.
2. Only include purchasable product line items. Exclude subtotals, tax lines, totals, payment lines, change lines, loyalty/rewards lines, store headers, and dates.
3. Prices are numbers (3.99 not "$3.99"). Negative prices indicate refunds.
4. "productName" should expand common receipt abbreviations into readable names (e.g. "ORG BLK BEANS" → "Organic Black Beans", "GRN BELL PEPR" → "Green Bell Pepper"). Use your best judgment — do NOT skip items just because the abbreviation is unclear. If you can't expand it, use the raw text.
5. "searchQuery" should be a natural-language query suitable for searching the Open Food Facts database. Include likely brand or category if inferable.
6. "confidence" is 0.0–1.0 reflecting how sure you are the line is a real product with correct price. Use lower values for blurry or hard-to-read lines.
7. "isPromotion" is true if the line represents a discount, coupon, or sale price adjustment.
8. If quantity > 1, unitPrice should be the per-unit price and totalPrice the line total.
9. For weighted items (e.g. "1.23 lb @ $2.99/lb"), set quantity to the weight and unitPrice to the per-unit rate.

Return ONLY the JSON object. No wrapping, no markdown fences.`;

export async function POST(request: NextRequest) {
  try {
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { error: "Groq API not configured" },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { imageBase64, storeContext, userHint } = body;

    if (!imageBase64 || typeof imageBase64 !== "string") {
      return NextResponse.json(
        { error: "imageBase64 is required" },
        { status: 400 }
      );
    }

    const startTime = Date.now();

    // Build user message with optional context
    let userText = "Parse this receipt image and extract all product line items.";

    if (storeContext) {
      userText += ` This receipt is from "${storeContext.chainName || storeContext.storeName || "a store"}".`;
    }

    if (userHint) {
      userText += ` User note: ${userHint}`;
    }

    // Detect image MIME type from base64 header or default to jpeg
    let mimeType = "image/jpeg";
    if (imageBase64.startsWith("/9j/")) {
      mimeType = "image/jpeg";
    } else if (imageBase64.startsWith("iVBOR")) {
      mimeType = "image/png";
    } else if (imageBase64.startsWith("R0lGOD")) {
      mimeType = "image/gif";
    } else if (imageBase64.startsWith("UklGR")) {
      mimeType = "image/webp";
    }

    // Strip data URL prefix if present
    let rawBase64 = imageBase64;
    if (rawBase64.includes(",")) {
      const parts = rawBase64.split(",");
      // Extract mime from data URL if present
      const mimeMatch = parts[0].match(/data:([^;]+)/);
      if (mimeMatch) mimeType = mimeMatch[1];
      rawBase64 = parts[1];
    }

    // Call Groq Vision LLM — send image directly
    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: VISION_MODEL,
        messages: [
          { role: "system", content: RECEIPT_VISION_SYSTEM_PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: userText },
              {
                type: "image_url",
                image_url: {
                  url: `data:${mimeType};base64,${rawBase64}`,
                },
              },
            ],
          },
        ],
        temperature: 0.1,
        max_tokens: 4096,
        // Note: response_format json_object may not be supported with vision
        // We'll parse JSON from the response text instead
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Receipt Vision API] LLM error:", errorText);
      return NextResponse.json(
        { error: "Vision LLM API error", details: errorText },
        { status: response.status }
      );
    }

    const data = await response.json();
    const timeMs = Date.now() - startTime;

    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      return NextResponse.json(
        { error: "No content in vision LLM response" },
        { status: 500 }
      );
    }

    // Extract JSON from response — vision models sometimes wrap in markdown
    let parsed;
    try {
      // Try direct parse first
      parsed = JSON.parse(content);
    } catch {
      // Try extracting JSON from markdown code fences or other wrapper
      const jsonMatch = content.match(/```(?:json)?\s*([\s\S]*?)```/);
      if (jsonMatch) {
        try {
          parsed = JSON.parse(jsonMatch[1].trim());
        } catch {
          // Try finding a JSON object in the response
          const objectMatch = content.match(/\{[\s\S]*\}/);
          if (objectMatch) {
            try {
              parsed = JSON.parse(objectMatch[0]);
            } catch {
              console.error("[Receipt Vision API] Failed to parse LLM JSON:", content.substring(0, 500));
              return NextResponse.json(
                { error: "Invalid JSON from vision LLM", raw: content.substring(0, 1000) },
                { status: 500 }
              );
            }
          } else {
            console.error("[Receipt Vision API] No JSON found in response:", content.substring(0, 500));
            return NextResponse.json(
              { error: "No JSON in vision LLM response", raw: content.substring(0, 1000) },
              { status: 500 }
            );
          }
        }
      } else {
        // Last resort: find the outermost { ... }
        const objectMatch = content.match(/\{[\s\S]*\}/);
        if (objectMatch) {
          try {
            parsed = JSON.parse(objectMatch[0]);
          } catch {
            console.error("[Receipt Vision API] Failed to extract JSON:", content.substring(0, 500));
            return NextResponse.json(
              { error: "Invalid JSON from vision LLM", raw: content.substring(0, 1000) },
              { status: 500 }
            );
          }
        } else {
          return NextResponse.json(
            { error: "No JSON in vision LLM response", raw: content.substring(0, 1000) },
            { status: 500 }
          );
        }
      }
    }

    // Basic structural validation
    if (!Array.isArray(parsed.items)) {
      parsed.items = [];
      parsed.warnings = [...(parsed.warnings || []), "Vision LLM did not return items array"];
    }

    // Calculate average confidence for logging
    const avgConfidence = parsed.items?.length > 0
      ? parsed.items.reduce((sum: number, item: any) => sum + (item.confidence || 0), 0) / parsed.items.length
      : 0;

    console.log(`[Receipt Vision API] Parsed ${parsed.items?.length || 0} items in ${timeMs}ms (avg confidence: ${avgConfidence.toFixed(2)})`);

    return NextResponse.json({
      success: true,
      parsed,
      tokens: {
        prompt: data.usage?.prompt_tokens || 0,
        completion: data.usage?.completion_tokens || 0,
      },
      timeMs,
      avgConfidence,
    });
  } catch (err) {
    console.error("[Receipt Vision API] Error:", err);
    return NextResponse.json(
      { error: "Receipt vision parsing failed", details: String(err) },
      { status: 500 }
    );
  }
}
