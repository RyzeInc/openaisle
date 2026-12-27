// app/api/receipt/parse/route.ts
//
// Server-side receipt parsing using Groq LLM.
// Single model, strict JSON schema, chain-agnostic.

import { NextRequest, NextResponse } from "next/server";
import { refuseIfOverused } from "@/lib/readerLimits";

const LLM_MODEL = "llama-3.3-70b-versatile";
const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

// ─── Strict schema prompt ───────────────────────────────────────────
// The LLM must return EXACTLY this shape. Nothing else.
// The schema is chain-agnostic — no store-specific abbreviation logic.
const RECEIPT_PARSE_SYSTEM_PROMPT = `You are a receipt parser. Given raw OCR text from a retail receipt, extract structured JSON.

Return EXACTLY this JSON schema — no extra keys, no markdown, no commentary:

{
  "storeName": string | null,
  "storeAddress": string | null,
  "receiptDate": "YYYY-MM-DD" | null,
  "receiptTime": "HH:MM" | null,
  "items": [
    {
      "lineText": "<original OCR line>",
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
1. Only include purchasable product line items. Exclude subtotals, tax lines, totals, payment lines, change lines, loyalty/rewards lines, store headers, and dates.
2. Prices are numbers (3.99 not "$3.99"). Negative prices indicate refunds.
3. "productName" should expand common receipt abbreviations into readable names (e.g. "ORG BLK BEANS" → "Organic Black Beans", "GRN BELL PEPR" → "Green Bell Pepper"). Use your best judgment — do NOT skip items just because the abbreviation is unclear. If you can't expand it, use the raw text.
4. "searchQuery" should be a natural-language query suitable for searching the Open Food Facts database. Include likely brand or category if inferable.
5. "confidence" is 0.0–1.0 reflecting how sure you are the line is a real product with correct price. Use lower values for ambiguous lines.
6. "isPromotion" is true if the line represents a discount, coupon, or sale price adjustment.
7. If quantity > 1, unitPrice should be the per-unit price and totalPrice the line total.
8. For weighted items (e.g. "1.23 lb @ $2.99/lb"), set quantity to the weight and unitPrice to the per-unit rate.

Return ONLY the JSON object. No wrapping, no markdown fences.`;

export async function POST(request: NextRequest) {
  const refusal = await refuseIfOverused(request, "receipt");
  if (refusal) return refusal;
  try {
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        { error: "Groq API not configured" },
        { status: 503 }
      );
    }

    const body = await request.json();
    const { ocrText, storeContext, userHint } = body;

    if (!ocrText || typeof ocrText !== "string") {
      return NextResponse.json(
        { error: "ocrText is required" },
        { status: 400 }
      );
    }

    const startTime = Date.now();

    // Build user message — keep it simple, just the OCR text + optional context
    let userMessage = `Parse this receipt:\n\n${ocrText}`;

    if (storeContext) {
      userMessage += `\n\nContext: Store chain "${storeContext.chainName}", location "${storeContext.storeName}".`;
    }

    if (userHint) {
      userMessage += `\nUser note: ${userHint}`;
    }

    // Call Groq LLM
    const response = await fetch(GROQ_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: LLM_MODEL,
        messages: [
          { role: "system", content: RECEIPT_PARSE_SYSTEM_PROMPT },
          { role: "user", content: userMessage },
        ],
        temperature: 0.1,
        max_tokens: 4096,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("[Receipt Parse API] LLM error:", errorText);
      return NextResponse.json(
        { error: "LLM API error", details: errorText },
        { status: response.status }
      );
    }

    const data = await response.json();
    const timeMs = Date.now() - startTime;

    const content = data.choices[0]?.message?.content;
    if (!content) {
      return NextResponse.json(
        { error: "No content in LLM response" },
        { status: 500 }
      );
    }

    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      console.error("[Receipt Parse API] Failed to parse LLM JSON:", content.substring(0, 500));
      return NextResponse.json(
        { error: "Invalid JSON from LLM", raw: content.substring(0, 1000) },
        { status: 500 }
      );
    }

    // Basic structural validation — ensure items is an array
    if (!Array.isArray(parsed.items)) {
      parsed.items = [];
      parsed.warnings = [...(parsed.warnings || []), "LLM did not return items array"];
    }

    return NextResponse.json({
      success: true,
      parsed,
      tokens: {
        prompt: data.usage?.prompt_tokens || 0,
        completion: data.usage?.completion_tokens || 0,
      },
      timeMs,
    });
  } catch (err) {
    console.error("[Receipt Parse API] Error:", err);
    return NextResponse.json(
      { error: "Receipt parsing failed", details: String(err) },
      { status: 500 }
    );
  }
}
