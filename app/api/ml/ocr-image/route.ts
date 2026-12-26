// app/api/ml/ocr-image/route.ts
//
// Shelf-label understanding via a vision model (see lib/ml/visionClient.ts).
// Reads a price-tag image and returns EVERY price form present on the tag:
// display price + basis, unit price + basis, size, promotions, variable-weight.
// This is the single price-reading path for all devices (desktop + iOS).

import { NextRequest, NextResponse } from "next/server";
// Single source of truth for the label shape — keep the API response and
// the scanner types from drifting apart.
import type { ShelfLabelData as ShelfLabel } from "@/lib/scanner/types";
import { repairUnitPriceMagnitude } from "@/lib/priceBasisInference";
import {
  readImageWithVision,
  activeVisionProvider,
  activeVisionModel,
} from "@/lib/ml/visionClient";

export const maxDuration = 30; // seconds



const SHELF_LABEL_SYSTEM_PROMPT = `You read a single US retail SHELF PRICE TAG from an image and output ONLY strict JSON.
Capture EVERY piece of organizable detail printed on the tag — pricing, product identity, store codes, and callouts.

Return EXACTLY this JSON schema, no markdown, no commentary:
{
  "displayPrice": number | null,       // the big/main price printed on the tag
  "displayBasis": "each" | "lb" | "oz" | "fl_oz" | "ct" | "100ct" | "kg" | "g" | null,
  "unitPrice": number | null,          // the smaller "unit price" (e.g. 0.19 for "$0.19/oz")
  "unitBasis": "oz" | "lb" | "fl_oz" | "ct" | "100ct" | "kg" | "g" | "each" | null,
  "isVariableWeight": boolean,
  "sizeText": string | null,           // package size as printed, e.g. "18.8 oz", "6 ct"
  "promo": {
    "type": "multibuy" | "sale" | "bogo" | "coupon" | null,
    "text": string | null,
    "quantity": number | null,
    "totalPrice": number | null,
    "effectiveEach": number | null
  },
  "productName": string | null,
  "confidence": number,                // 0.0-1.0, certainty about displayPrice

  "wasPrice": number | null,           // "Was $2.69", "WAS $24.96", "WAS $7.97"
  "savingsAmount": number | null,      // the 3.96 in "SAVE 3.96 ON 2"
  "savingsQuantity": number | null,    // the 2 in "SAVE 3.96 ON 2"

  "brand": string | null,
  "sizeAlternatives": string[],        // "10.7 or 12-oz pkg." -> ["10.7 oz","12 oz"]
  "secondaryItems": string[],          // "or Velveeta Cheese Slices, 16-oz pkg."

  "sku": string | null,                // store item number printed on the tag
  "upcFragment": string | null,        // partial UPC like "UPC 0530"
  "barcodePresent": boolean,
  "qrPresent": boolean,

  "retailer": string | null,           // ALDI, Kroger, Walmart, Target, ...
  "storeNumber": string | null,
  "department": string | null,         // GROC, MEA, DEL, BAK, PRO, DIS
  "batchNumber": string | null,        // print batch, e.g. "(1557)"
  "adStartDate": string | null,        // "YYYY-MM-DD" if derivable, else as printed
  "priceValidUntil": string | null,    // "YYYY-MM-DD" if printed
  "planogram": { "facing": number | null, "capacity": number | null },  // "FAC 1 CAP 6"

  "tagType": "regular"|"sale"|"clearance"|"rollback"|"price_drop"|"new"|"seasonal_find"|"fan_favorite"|"multibuy"|"unknown",
  "labelFormat": "paper"|"esl"|"handwritten"|"unknown",
  "badges": string[],                  // callouts as printed: ["ROLLBACK"], ["PRICE DROPS"], ["NEW!"]
  "quantityLimit": string | null,      // "QUANTITY LIMITS PER HOUSEHOLD APPLY", "Limit 4"

  "nutritionCallout": {
    "program": string | null, "servingSize": string | null, "calories": number | null,
    "sugarG": number | null, "sodiumMg": number | null, "fiberG": number | null, "satFatG": number | null
  } | null
}

Rules:
- Prices are NUMBERS, not strings: 3.99, not "$3.99". Cent tags like "99¢" -> 0.99, "10.8¢ per oz" -> unitPrice 0.108.
- "2 FOR $7" => displayBasis "each", promo.type "multibuy", quantity 2, totalPrice 7, effectiveEach 3.5, displayPrice = 3.5, tagType "multibuy".
- If the big price is "$3.99 /lb", set displayPrice 3.99, displayBasis "lb", isVariableWeight true.
- Unit price is the small legally-required "price per unit" line; keep it separate from displayPrice.
- A footer like "(1557) 0401 MEA 1218 71116" is: batchNumber "(1557)", adStartDate MMDD "0401", department "MEA", storeNumber "1218", sku "71116".
- "FAC 1 CAP 6" -> planogram.facing 1, planogram.capacity 6.
- Glossy e-ink tags with a QR code are labelFormat "esl"; printed cardstock is "paper".
- Product names on ESL tags are heavily abbreviated ("DVE APA PCH&CT", "BHG CTN WHT BKT FQ"). Report productName EXACTLY as printed — do NOT expand abbreviations; downstream code handles that.
- A tag may price several sizes or several products. Put extra sizes in sizeAlternatives and extra products in secondaryItems rather than merging them into productName.
- Use empty arrays [] (not null) for badges, sizeAlternatives, secondaryItems when none.
- If a field is absent, use null (false for booleans). Never invent a value.
- The photo may also show products and neighbouring tags. Read ONE tag only: the one with the barcode you are told about, otherwise the most central one. Never take a price from a different tag.
- If no shelf tag is visible (for example, only a product's packaging), return displayPrice null and confidence 0, but still fill in productName, brand and sizeText from the packaging.
- If you cannot read a price at all, return displayPrice null and confidence 0.
- Output ONLY the JSON object.`;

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

function coerceNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = parseFloat(v.replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function normalizeLabel(raw: Record<string, unknown>): ShelfLabel {
  const promoRaw = (raw.promo ?? null) as Record<string, unknown> | null;
  const promo =
    promoRaw && typeof promoRaw === "object"
      ? {
          type: (promoRaw.type as string) ?? null,
          text: (promoRaw.text as string) ?? null,
          quantity: coerceNumber(promoRaw.quantity),
          totalPrice: coerceNumber(promoRaw.totalPrice),
          effectiveEach: coerceNumber(promoRaw.effectiveEach),
        }
      : null;

  // Only keep a promo object if it actually carries information
  const hasPromo =
    promo && (promo.type || promo.text || promo.quantity || promo.totalPrice || promo.effectiveEach);

  const planoRaw = (raw.planogram ?? null) as Record<string, unknown> | null;
  const plano =
    planoRaw && typeof planoRaw === "object"
      ? { facing: coerceNumber(planoRaw.facing), capacity: coerceNumber(planoRaw.capacity) }
      : null;

  const nutRaw = (raw.nutritionCallout ?? null) as Record<string, unknown> | null;
  const nutrition =
    nutRaw && typeof nutRaw === "object"
      ? {
          program: (nutRaw.program as string) ?? null,
          servingSize: (nutRaw.servingSize as string) ?? null,
          calories: coerceNumber(nutRaw.calories),
          sugarG: coerceNumber(nutRaw.sugarG),
          sodiumMg: coerceNumber(nutRaw.sodiumMg),
          fiberG: coerceNumber(nutRaw.fiberG),
          satFatG: coerceNumber(nutRaw.satFatG),
        }
      : null;
  const hasNutrition =
    nutrition && Object.values(nutrition).some((v) => v !== null && v !== undefined);

  const strArray = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.length > 0) : [];

  const displayPrice = coerceNumber(raw.displayPrice);
  const unitBasis = (raw.unitBasis as string) ?? null;
  const { unitPrice, corrected } = repairUnitPriceMagnitude(
    displayPrice,
    coerceNumber(raw.unitPrice),
    unitBasis,
  );
  if (corrected) {
    console.warn(
      `[Shelf OCR] unit price ${raw.unitPrice}/${unitBasis} exceeded display ` +
        `${displayPrice} — corrected cents→dollars to ${unitPrice}`,
    );
  }

  return {
    displayPrice,
    displayBasis: (raw.displayBasis as string) ?? null,
    unitPrice,
    unitBasis,
    isVariableWeight: raw.isVariableWeight === true,
    sizeText: (raw.sizeText as string) ?? null,
    promo: hasPromo ? promo : null,
    productName: (raw.productName as string) ?? null,
    confidence: Math.min(1, Math.max(0, coerceNumber(raw.confidence) ?? 0)),

    // Extended retail detail
    wasPrice: coerceNumber(raw.wasPrice),
    savingsAmount: coerceNumber(raw.savingsAmount),
    savingsQuantity: coerceNumber(raw.savingsQuantity),

    brand: (raw.brand as string) ?? null,
    sizeAlternatives: strArray(raw.sizeAlternatives),
    secondaryItems: strArray(raw.secondaryItems),

    sku: (raw.sku as string) ?? null,
    upcFragment: (raw.upcFragment as string) ?? null,
    barcodePresent: raw.barcodePresent === true,
    qrPresent: raw.qrPresent === true,

    retailer: (raw.retailer as string) ?? null,
    storeNumber: (raw.storeNumber as string) ?? null,
    department: (raw.department as string) ?? null,
    batchNumber: (raw.batchNumber as string) ?? null,
    adStartDate: (raw.adStartDate as string) ?? null,
    priceValidUntil: (raw.priceValidUntil as string) ?? null,
    planogram: plano && (plano.facing !== null || plano.capacity !== null) ? plano : null,

    tagType: (raw.tagType as ShelfLabel["tagType"]) ?? null,
    labelFormat: (raw.labelFormat as ShelfLabel["labelFormat"]) ?? null,
    badges: strArray(raw.badges),
    quantityLimit: (raw.quantityLimit as string) ?? null,

    nutritionCallout: hasNutrition ? nutrition : null,
  };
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
