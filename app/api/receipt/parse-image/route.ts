// app/api/receipt/parse-image/route.ts
//
// Server-side receipt parsing using a vision model (see lib/ml/visionClient.ts).
// Sends the receipt IMAGE directly to a vision model — no separate OCR step.
// This replaces the broken PaddleOCR → text → LLM pipeline.

import { NextRequest, NextResponse } from "next/server";
import { readImageWithVision, activeVisionProvider } from "@/lib/ml/visionClient";

// Allow larger request bodies for base64 receipt images (App Router style)
export const maxDuration = 60; // seconds — a long receipt takes a while to write out

// ─── Strict schema prompt ───────────────────────────────────────────
// Same schema as /api/receipt/parse but the model reads from the image directly.
const RECEIPT_VISION_SYSTEM_PROMPT = `You are a receipt parser. You will be shown an image of a retail receipt. Read every line of text in the image carefully, then extract structured JSON.

Return EXACTLY this JSON schema — no extra keys, no markdown, no commentary:

{
  "storeName": string | null,
  "storeAddress": string | null,
  "storePhone": string | null,
  "storeNumber": string | null,        // "Store #1234" — distinguishes locations of the same chain
  "city": string | null,
  "state": string | null,              // 2-letter code
  "zipCode": string | null,
  "receiptDate": "YYYY-MM-DD" | null,
  "receiptTime": "HH:MM" | null,
  "printedReceiptNumber": string | null,  // the receipt # printed on the paper
  "transactionId": string | null,         // POS/internal transaction id, if separate
  "receiptBarcode": string | null,        // digits under the receipt's barcode, if legible
  "laneNumber": string | null,
  "itemCountPrinted": number | null,      // "# ITEMS SOLD 23" as printed
  "totalSavings": number | null,
  "paymentMethod": string | null,
  "items": [
    {
      "lineText": "<the product line exactly as printed, without its price or the weight, quantity and discount lines under it>",
      "brand": "<brand, spelled out>" | null,
      "productName": "<human-readable product name, WITHOUT the brand>",
      "barcode": "<UPC/EAN barcode if visible on receipt, null otherwise>",
      "quantity": <number, default 1>,
      "unit": "lb" | "kg" | "oz" | null,   // only for items sold by weight
      "unitPrice": <number | null>,
      "totalPrice": <number>,               // what was actually paid for the line
      "regularPrice": <number | null>,      // the line's price before a discount, if printed
      "discountLabel": string | null,       // the discount as printed, e.g. "Savings with Prime"
      "sizeText": string | null,            // package size on the line, e.g. "12 OZ"
      "itemCode": string | null,            // the store's item number or produce code on the line, not the barcode
      "department": string | null,          // the heading the line is printed under, e.g. "GROCERY"
      "taxCode": string | null,             // the letters beside the price, e.g. "T F"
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
4. "productName" should expand common receipt abbreviations into readable names (e.g. "ORG BLK BEANS" → "Organic Black Beans", "GRN BELL PEPR" → "Green Bell Pepper"). Use your best judgment — do NOT skip items just because the abbreviation is unclear. Expand each abbreviation to what this kind of store sells: on a makeup line at a drugstore "SET SPR" is "Setting Spray", "MS" is "Mascara" and "FNDTN" is "Foundation". Most have one sensible meaning once you read the whole line ("CREAMER PLNT BSD" is "Plant-Based Creamer"), so expand those. Only when letters could stand for nothing you know, keep them as printed in "productName" and leave them out of "searchQuery", instead of making up a word to fit.
   "brand" is who makes it, spelled out from the receipt's abbreviation ("CHOB" → "Chobani", "KRFT" → "Kraft"). Brand codes usually come first on the line. A store's own brand is a brand too ("GV" → "Great Value"). Work out the brand from the letters, the product, the store and the barcode together: at a pet store "SD" is Hill's Science Diet ("SD C" is its cat food), and lines whose barcodes start with the same six digits come from the same company. Use that same brand in "searchQuery". When you know of no brand that fits the letters, return the letters as printed. Never pick a brand only because its initials match. Letters printed under or beside the price ("T F", "StCo") are the store's own codes, never a brand.
   Add nothing to "productName" or "searchQuery" that the line doesn't say or its abbreviations don't stand for. If it doesn't say which animal, flavor, age or form it is, leave that out. Use null when nothing on the line stands for a brand, as with most loose produce.
5. "searchQuery" should be a natural-language query suitable for searching the Open Food Facts database. Include likely brand or category if inferable.
6. "confidence" is 0.0–1.0 reflecting how sure you are the line is a real product with correct price. Use lower values for blurry or hard-to-read lines.
7. A discount printed near a product ("Reg $7.29", "Savings with Prime ($2.19)", "You saved 1.00", a coupon) belongs to that product. Do not return it as its own item. Put the price before the discount in "regularPrice", what was paid in "totalPrice", and the wording in "discountLabel" without the amount. Set "isPromotion" to true on that product. "regularPrice" is for the whole line, like "totalPrice": 12 at $2.69 is 32.28. Points, rewards or store credit the shopper spent on a line work the same way: put the price before them in "regularPrice" and "Points Redemption" in "discountLabel", but leave "isPromotion" false. A discount that applies to the whole receipt is not an item either.
8. If quantity > 1, unitPrice should be the per-unit price and totalPrice the line total.
9. For weighted items (e.g. "1.23 lb @ $2.99/lb"), set quantity to the weight, unit to the unit of weight, and unitPrice to the per-unit rate. A package size in the name ("CARROT 2LB") is not a weight: quantity stays 1 and unit null.
10. Capture store identity precisely. "storeNumber" is the store's own number ("Store #1234", "#0812"), NOT the transaction id — it is what distinguishes two locations of the same chain.
11. Receipts often print BOTH a customer-facing receipt number and an internal transaction id. Put the human-quotable one in "printedReceiptNumber" and the POS id in "transactionId". If only one is present, use "printedReceiptNumber".
12. "itemCountPrinted" is the receipt's own tally ("# ITEMS SOLD 23", "TOTAL ITEMS 12") — report it even though you also return the items array. It is used to detect lines you may have missed.
13. If the receipt shows a barcode with legible digits beneath it, put those digits in "receiptBarcode".
14. Add a warning to "warnings" for anything unreadable, cut off, or ambiguous — a faded line is far better flagged than guessed.
15. "paymentMethod" is only the kind of payment ("American Express", "Debit", "Cash"). Never include any card digits.
16. Never return anything about the shopper or the cashier, in any field or warning: names, phone numbers, email, member or loyalty numbers, points balances, card digits, or prescriptions. Leave prescription lines out of items and say in "warnings" only that a line was left out.

Return ONLY the JSON object. No wrapping, no markdown fences.`;

export async function POST(request: NextRequest) {
  try {
    if (activeVisionProvider() === "none") {
      return NextResponse.json(
        { error: "No vision provider configured. Set ANTHROPIC_API_KEY or GROQ_API_KEY." },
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

    // Provider chosen by which API key is set (Claude preferred, else Groq).
    //
    // IMPORTANT: providers count the max_tokens *reservation* against the
    // per-request rate-limit budget, not just the tokens actually used. At
    // 8192 every receipt exceeded Groq's free-tier 8000 TPM ceiling and was
    // rejected before inference started — regardless of image size. Measured
    // usage on a 17-line receipt: 1311 prompt / 488 completion, so 4096 is
    // ample. Raise via RECEIPT_MAX_TOKENS on a paid tier for long receipts.
    // Claude has no such reservation, and a 60-line receipt needs the room.
    const result = await readImageWithVision({
      systemPrompt: RECEIPT_VISION_SYSTEM_PROMPT,
      userText,
      imageBase64: rawBase64,
      mimeType,
      maxTokens: Number(
        process.env.RECEIPT_MAX_TOKENS ?? (activeVisionProvider() === "anthropic" ? 16000 : 4096),
      ),
    });

    if (!result.ok) {
      console.error("[Receipt Vision API] LLM error:", result.provider, result.error);
      return NextResponse.json(
        { error: "Vision LLM API error", details: result.error },
        { status: result.status ?? 500 }
      );
    }

    const timeMs = result.latencyMs;
    const content = result.content;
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
        prompt: result.promptTokens,
        completion: result.completionTokens,
      },
      timeMs,
      model: result.model,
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
