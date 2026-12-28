// lib/receipt/receiptParser.ts

/**
 * Receipt Parser
 * 
 * Calls /api/receipt/parse (server-side Groq LLM) and maps the strict
 * JSON response into our internal ParsedReceipt type.
 * 
 * The LLM returns items matching LLMReceiptParseResponse — the API route
 * prompt enforces this schema via response_format: json_object.
 */

import { canonicalBrand } from "@/lib/brands";
import type {
  ReceiptLineRaw,
  ReceiptItem,
  ReceiptMetadata,
  ParsedReceipt,
  LLMReceiptParseRequest,
  LLMReceiptParseResponse,
  ReceiptItemFlags,
  ConfidenceLevel,
} from "./types";

/** The photo couldn't be read. The message is written for the shopper. */
export class ReaderError extends Error {
  /** Asking again soon won't help: a limit was reached, or the reader is off. */
  constructor(message: string, readonly settled = false) {
    super(message);
  }
}

/** Reading a long receipt takes a while. More than this and it's stuck. */
const READER_MS = 75_000;

/**
 * Generate a unique ID
 */
function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Call the vision API route for receipt parsing (image → structured JSON in one step)
 */
async function callVisionLLMForParsing(
  imageBase64: string,
  storeContext?: LLMReceiptParseRequest["storeContext"]
): Promise<{ response: LLMReceiptParseResponse; tokens: { prompt: number; completion: number }; timeMs: number; model: string }> {
  let res: Response;
  try {
    res = await fetch("/api/receipt/parse-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imageBase64,
        storeContext,
      }),
      signal: AbortSignal.timeout(READER_MS),
    });
  } catch {
    throw new ReaderError(
      navigator.onLine ? "Reading it took too long. The signal may be weak here." : "There's no signal right now.",
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.success) {
    const known = res.status === 429 || res.status === 503;
    throw new ReaderError((known && data.error) || "The photo reader didn't answer.", known);
  }

  return {
    response: data.parsed as LLMReceiptParseResponse,
    tokens: data.tokens,
    timeMs: data.timeMs,
    model: data.model ?? "unknown",
  };
}

/**
 * Call the API route for receipt parsing (keeps API key secure on server)
 */
async function callLLMForParsing(
  request: LLMReceiptParseRequest
): Promise<{ response: LLMReceiptParseResponse; tokens: { prompt: number; completion: number }; timeMs: number }> {
  const res = await fetch("/api/receipt/parse", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ocrText: request.ocrText,
      storeContext: request.storeContext,
      userHint: request.userHint,
    }),
  });
  
  if (!res.ok) {
    const error = await res.text();
    throw new Error(`Receipt parse API error: ${res.status} - ${error}`);
  }
  
  const data = await res.json();
  
  if (!data.success) {
    throw new Error(data.error || "Receipt parsing failed");
  }
  
  return {
    response: data.parsed as LLMReceiptParseResponse,
    tokens: data.tokens,
    timeMs: data.timeMs,
  };
}

/**
 * Numeric confidence → ConfidenceLevel
 */
function scoreToConfidence(score: number): ConfidenceLevel {
  if (score >= 0.8) return "high";
  if (score >= 0.5) return "medium";
  return "low";
}

/**
 * Build item flags from the parsed item and its raw line text
 */
function buildItemFlags(confidence: number, lineText: string): ReceiptItemFlags {
  const lower = lineText.toLowerCase();
  return {
    needsReview: confidence < 0.7,
    mayBePromotion: /discount|save|off|sale|promo|coupon/i.test(lower),
    isRefund: /refund|return|void/i.test(lower),
    isTaxLine: false,    // LLM already filters these out
    isSubtotal: false,
    isTotal: false,
    isPaymentLine: false,
    unknownFormat: confidence < 0.4,
    duplicateDetected: false,
  };
}

/**
 * The date printed on the receipt, in the shopper's own time zone.
 *
 * `new Date("2026-11-29")` means midnight in London, which is still the 28th
 * anywhere in the US. With no printed time, noon keeps it on the right day.
 */
export function parseReceiptDate(date?: string | null, time?: string | null): Date | null {
  const d = date?.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!d) return null;
  const [year, month, day] = d.slice(1).map(Number);
  const t = time?.match(/^(\d{1,2}):(\d{2})/);
  const [hour, minute] = t ? [Number(t[1]), Number(t[2])] : [12, 0];
  const parsed = new Date(year, month - 1, day, hour, minute);
  // Rolls over on nonsense like month 13, so check it stuck.
  return parsed.getMonth() === month - 1 && parsed.getDate() === day ? parsed : null;
}

/**
 * A creased year is easily misread, and it decides whether a price counts as
 * current. Many receipts repeat the date in the number under the barcode, and
 * none can be from the future.
 */
export function checkYear(date: string | null | undefined, barcode: string, now = new Date()): string | null {
  const [, year, month, day] = date?.match(/^(\d{4})-(\d{2})-(\d{2})/) ?? [];
  if (!year) return date ?? null;
  const digits = barcode.replace(/\D/g, "");
  const inBarcode = (y: string) => digits.includes(month + day + y) || digits.includes(y + month + day);
  if (inBarcode(year)) return date!;
  const tomorrow = now.getTime() + 86_400_000;
  const possible = Array.from({ length: 10 }, (_, i) => String(now.getFullYear() - i)).filter((y) => new Date(+y, +month - 1, +day).getTime() <= tomorrow);
  const isFuture = new Date(+year, +month - 1, +day).getTime() > tomorrow;
  const right = possible.find(inBarcode) ?? (isFuture ? possible[0] : year);
  return `${right}-${month}-${day}`;
}

/** How many things were bought, the way a receipt's own tally counts them. */
export function countUnits(items: Pick<ReceiptItem, "unit" | "quantity">[]): number {
  return items.reduce(
    // Something weighed counts as one item, however heavy it is.
    (sum, i) => sum + (!i.unit && Number.isFinite(i.quantity) && i.quantity > 0 ? Math.round(i.quantity) : 1),
    0,
  );
}

const WEIGHT_UNITS = { lb: "lb", lbs: "lb", kg: "kg", oz: "oz" } as const;

/** One line from the reader, as the app keeps it. */
export function toReceiptItem(
  item: LLMReceiptParseResponse["items"][number],
  index: number,
  ocrConfidence?: number,
): ReceiptItem {
  const confidence = typeof item.confidence === "number" ? item.confidence : 0.5;
  const flags = buildItemFlags(confidence, item.lineText || "");
  if (item.isPromotion) flags.mayBePromotion = true;

  const unit = WEIGHT_UNITS[item.unit?.toLowerCase().replace(/\.$/, "") as keyof typeof WEIGHT_UNITS] ?? null;
  let regularPrice = item.regularPrice ?? null;
  // Below what was paid for all of them, it can only be the price of one.
  if (regularPrice !== null && regularPrice < item.totalPrice && regularPrice * item.quantity > item.totalPrice + 0.005) {
    regularPrice = Math.round(regularPrice * item.quantity * 100) / 100;
  }
  const discounted = regularPrice !== null && regularPrice > item.totalPrice;

  return {
    id: generateId(),
    lineNumber: index + 1,
    rawText: item.lineText || item.productName,
    ocrConfidence: ocrConfidence ?? confidence,
    productName: item.productName,
    brand: canonicalBrand(item.brand) ?? null,
    quantity: item.quantity ?? 1,
    unit,
    sizeText: item.sizeText?.trim() || null,
    itemCode: item.itemCode ? String(item.itemCode) : null,
    department: item.department?.trim() || null,
    taxCode: item.taxCode?.trim() || null,
    unitPrice: item.unitPrice ?? null,
    totalPrice: item.totalPrice,
    regularPrice: discounted ? regularPrice : null,
    discountLabel: discounted ? item.discountLabel?.trim() || null : null,
    searchQuery: item.searchQuery || undefined,
    matchedProduct: item.barcode ? { upc: item.barcode, name: item.productName } : null,
    matchConfidence: scoreToConfidence(confidence),
    matchMethod: item.barcode ? "upc_receipt" : "unmatched",
    flags,
    userCorrected: false,
  };
}

/**
 * Parse receipt using LLM (via secure API route)
 */
export async function parseReceiptWithLLM(
  ocrText: string,
  ocrLines: ReceiptLineRaw[],
  imageDataUrl: string,
  ocrProcessingTimeMs: number,
  storeContext?: LLMReceiptParseRequest["storeContext"]
): Promise<ParsedReceipt> {
  const scannedAt = Date.now();
  const receiptId = generateId();
  
  if (!ocrText || ocrText.trim().length === 0) {
    throw new Error("Cannot parse receipt: OCR text is empty");
  }
  
  // Call LLM via API route
  const { response, tokens, timeMs } = await callLLMForParsing({ ocrText, storeContext });
  
  console.log("[Receipt Parser] LLM returned", response.items?.length ?? 0, "items");
  
  // Map LLM items → ReceiptItem[]
  const items: ReceiptItem[] = (response.items || [])
    .filter(item => {
      // Safety: skip anything without a product name or price
      return item.productName && typeof item.totalPrice === "number" && item.totalPrice !== 0;
    })
    .map((item, index) => toReceiptItem(item, index, ocrLines[index]?.ocrConfidence ?? 0.5));
  
  // Parse date
  const receiptDate = parseReceiptDate(response.receiptDate, response.receiptTime);
  
  const metadata: ReceiptMetadata = {
    storeName: response.storeName ?? null,
    storeAddress: response.storeAddress ?? null,
    storePhone: null,
    receiptDate,
    receiptTime: response.receiptTime ?? null,
    registerNumber: null,
    transactionId: null,
    subtotal: response.subtotal ?? null,
    taxTotal: response.taxTotal ?? null,
    total: response.total ?? null,
    paymentMethod: null,
    changeGiven: null,
  };
  
  // Overall confidence
  const avgConfidence = items.length > 0
    ? items.reduce((sum, i) => sum + (i.matchConfidence === "high" ? 1 : i.matchConfidence === "medium" ? 0.6 : 0.3), 0) / items.length
    : 0;
  
  return {
    id: receiptId,
    imageDataUrl,
    rawOcrText: ocrText,
    ocrEngine: "paddleocr",
    ocrProcessingTimeMs,
    metadata,
    items,
    llmModel: "llama-3.3-70b-versatile",
    llmPromptTokens: tokens.prompt,
    llmCompletionTokens: tokens.completion,
    llmProcessingTimeMs: timeMs,
    overallConfidence: scoreToConfidence(avgConfidence),
    parseWarnings: response.warnings || [],
    scannedAt,
    processedAt: Date.now(),
  };
}

/**
 * Resize a data URL image so the longest edge is ≤ maxDim pixels.
 * Returns a JPEG data URL. Keeps aspect ratio.
 * This runs client-side (browser canvas) to avoid sending huge payloads to the API.
 */
export function resizeImageForVision(dataUrl: string, maxDim = 1536): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new window.Image();
    img.onload = () => {
      const { width, height } = img;
      // Skip if already small enough
      if (width <= maxDim && height <= maxDim) {
        resolve(dataUrl);
        return;
      }
      const scale = maxDim / Math.max(width, height);
      const newW = Math.round(width * scale);
      const newH = Math.round(height * scale);

      const canvas = document.createElement("canvas");
      canvas.width = newW;
      canvas.height = newH;
      const ctx = canvas.getContext("2d");
      if (!ctx) { resolve(dataUrl); return; }

      ctx.drawImage(img, 0, 0, newW, newH);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("Failed to load image for resize"));
    img.src = dataUrl;
  });
}

/**
 * Parse receipt by sending image directly to a Vision LLM.
 * Skips OCR entirely — the vision model reads the receipt image natively.
 * This is the primary approach since PaddleOCR performs poorly on receipts.
 */
export async function parseReceiptWithVision(
  imageDataUrl: string,
  storeContext?: LLMReceiptParseRequest["storeContext"]
): Promise<ParsedReceipt> {
  const scannedAt = Date.now();
  const receiptId = generateId();

  // Resize large images to keep payload small and within Groq limits
  const resizedDataUrl = await resizeImageForVision(imageDataUrl, 1536);

  // Strip data URL prefix to get raw base64 for the API
  let imageBase64 = resizedDataUrl;
  if (imageBase64.includes(",")) {
    imageBase64 = imageBase64.split(",")[1];
  }

  // Call vision LLM via API route
  const { response, tokens, timeMs, model } = await callVisionLLMForParsing(imageBase64, storeContext);

  console.log("[Receipt Parser] Vision LLM returned", response.items?.length ?? 0, "items in", timeMs, "ms");

  // Map LLM items → ReceiptItem[] (same mapping as text-based parser)
  const items: ReceiptItem[] = (response.items || [])
    .filter(item => {
      return item.productName && typeof item.totalPrice === "number" && item.totalPrice !== 0;
    })
    .map((item, index) => toReceiptItem(item, index)); // The vision model rates its own reading.

  // Parse date
  const { receiptBarcode } = response as { receiptBarcode?: unknown };
  const receiptDate = parseReceiptDate(checkYear(response.receiptDate, String(receiptBarcode ?? "")), response.receiptTime);

  // The model returns richer metadata than the legacy response type declares.
  const raw = response as unknown as Record<string, unknown>;
  const str = (k: string) => (typeof raw[k] === "string" ? (raw[k] as string) : null);
  const num = (k: string) => (typeof raw[k] === "number" ? (raw[k] as number) : null);

  const metadata: ReceiptMetadata = {
    storeName: response.storeName ?? null,
    storeAddress: response.storeAddress ?? null,
    storePhone: str("storePhone"),
    receiptDate,
    receiptTime: response.receiptTime ?? null,
    registerNumber: str("laneNumber"),
    transactionId: str("transactionId"),
    subtotal: response.subtotal ?? null,
    taxTotal: response.taxTotal ?? null,
    total: response.total ?? null,
    paymentMethod: str("paymentMethod"),
    changeGiven: null,

    storeNumber: str("storeNumber"),
    city: str("city"),
    state: str("state"),
    zipCode: str("zipCode"),
    printedReceiptNumber: str("printedReceiptNumber"),
    receiptBarcode: str("receiptBarcode"),
    laneNumber: str("laneNumber"),
    itemCountPrinted: num("itemCountPrinted"),
    totalSavings: num("totalSavings"),
    captureMode: null, // set by the caller (archive vs live)
  };

  const warnings = [...(response.warnings || [])];

  // Cross-check the receipt's own tally against what we parsed. This is the
  // cheapest possible detector for a silently dropped line — the receipt
  // tells us how many items it has, so a mismatch is objective evidence the
  // parse is incomplete rather than something we have to guess at.
  if (metadata.itemCountPrinted != null) {
    const parsedUnits = countUnits(items);
    if (parsedUnits !== metadata.itemCountPrinted) {
      warnings.push(
        `Item count mismatch: receipt says ${metadata.itemCountPrinted}, parsed ${parsedUnits}. Some lines may be missing or misread.`,
      );
    }
  }

  const avgConfidence = items.length > 0
    ? items.reduce((sum, i) => sum + (i.matchConfidence === "high" ? 1 : i.matchConfidence === "medium" ? 0.6 : 0.3), 0) / items.length
    : 0;

  // Build raw OCR text from the parsed items for training/debug purposes
  const rawOcrText = items.map(i => i.rawText).join("\n");

  return {
    id: receiptId,
    imageDataUrl,
    rawOcrText,
    ocrEngine: "groq-vision",
    ocrProcessingTimeMs: 0,
    metadata,
    items,
    llmModel: model,
    llmPromptTokens: tokens.prompt,
    llmCompletionTokens: tokens.completion,
    llmProcessingTimeMs: timeMs,
    overallConfidence: scoreToConfidence(avgConfidence),
    parseWarnings: warnings,
    scannedAt,
    processedAt: Date.now(),
  };
}

/**
 * Regex-based fallback parser for when LLM is unavailable
 * Less accurate but works offline
 */
export function parseReceiptFallback(
  ocrText: string,
  ocrLines: ReceiptLineRaw[],
  imageDataUrl: string,
  ocrProcessingTimeMs: number
): ParsedReceipt {
  const scannedAt = Date.now();
  const receiptId = generateId();
  
  // Common price patterns
  const pricePattern = /\$?\d+\.\d{2}/g;
  const quantityPattern = /^(\d+)\s*[@xX]\s*/;
  const weightPattern = /(\d+\.?\d*)\s*(lb|oz|kg|g)\b/i;
  
  const items: ReceiptItem[] = [];
  
  for (const line of ocrLines) {
    const text = line.text.trim();
    if (text.length < 3) continue;
    
    // Skip obvious non-product lines
    const lowerText = text.toLowerCase();
    if (
      /^(total|subtotal|tax|cash|card|change|thank|receipt)/i.test(lowerText) ||
      /^\d{2}[\/\-]\d{2}[\/\-]\d{2,4}/.test(text) // Date
    ) {
      continue;
    }
    
    // Try to extract price
    const prices = text.match(pricePattern);
    if (!prices || prices.length === 0) continue;
    
    // Get the last price (usually the total for that line)
    const totalPriceStr = prices[prices.length - 1].replace("$", "");
    const totalPrice = parseFloat(totalPriceStr);
    if (isNaN(totalPrice)) continue;
    
    // Try to extract quantity
    let quantity = 1;
    let unitPrice: number | null = null;
    const qtyMatch = text.match(quantityPattern);
    if (qtyMatch) {
      quantity = parseInt(qtyMatch[1], 10);
      if (prices.length > 1) {
        unitPrice = parseFloat(prices[0].replace("$", ""));
      } else {
        unitPrice = totalPrice / quantity;
      }
    }
    
    // Try to extract weight
    const weightMatch = text.match(weightPattern);
    if (weightMatch) {
      quantity = parseFloat(weightMatch[1]);
      if (prices.length > 1) {
        unitPrice = parseFloat(prices[0].replace("$", ""));
      }
    }
    
    // Extract product name (remove price and quantity info)
    let productName = text
      .replace(pricePattern, "")
      .replace(quantityPattern, "")
      .replace(weightPattern, "")
      .replace(/[@xX]/g, "")
      .trim();
    
    if (productName.length < 2) {
      productName = `Item ${items.length + 1}`;
    }
    
    items.push({
      id: generateId(),
      lineNumber: line.lineNumber,
      rawText: text,
      ocrConfidence: line.ocrConfidence,
      productName,
      quantity,
      unitPrice,
      totalPrice,
      matchedProduct: null,
      matchConfidence: "low",
      matchMethod: "unmatched",
      flags: {
        needsReview: true,
        mayBePromotion: /discount|save|off|sale/i.test(text),
        isRefund: /refund|return/i.test(text),
        isTaxLine: false,
        isSubtotal: false,
        isTotal: false,
        isPaymentLine: false,
        unknownFormat: false,
        duplicateDetected: false,
      },
      userCorrected: false,
    });
  }
  
  // Try to extract store name (usually first non-empty line)
  const storeName = ocrLines[0]?.text.trim() || null;
  
  // Try to find total
  let total: number | null = null;
  const totalLine = ocrLines.find(l => /^total/i.test(l.text.trim()));
  if (totalLine) {
    const match = totalLine.text.match(/\$?(\d+\.\d{2})/);
    if (match) total = parseFloat(match[1]);
  }
  
  return {
    id: receiptId,
    imageDataUrl,
    rawOcrText: ocrText,
    ocrEngine: "paddleocr",
    ocrProcessingTimeMs,
    metadata: {
      storeName,
      storeAddress: null,
      storePhone: null,
      receiptDate: null,
      receiptTime: null,
      registerNumber: null,
      transactionId: null,
      subtotal: null,
      taxTotal: null,
      total,
      paymentMethod: null,
      changeGiven: null,
    },
    items,
    llmModel: "fallback-regex",
    llmPromptTokens: 0,
    llmCompletionTokens: 0,
    llmProcessingTimeMs: 0,
    overallConfidence: "low",
    parseWarnings: ["Using fallback parser - results may be less accurate"],
    scannedAt,
    processedAt: Date.now(),
  };
}
