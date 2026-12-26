// lib/receipt/index.ts

/**
 * Receipt Scanning System
 * 
 * Exports all receipt scanning functionality:
 * - OCR engine for text extraction
 * - LLM-based parser for structured data
 * - Product matcher for OFF database integration
 * - Types and utilities
 */

export * from "./types";
export { checkMatches, matchKey, uncheckedMatches, type MatchCheck } from "./matchReview";
export { performReceiptOCR, terminateReceiptOCR } from "./receiptOCR";
export { parseReceiptWithLLM, parseReceiptWithVision, parseReceiptFallback, resizeImageForVision, countUnits } from "./receiptParser";
export { postprocessReceiptOCR } from "./receiptPostprocess";
export {
  searchProductsForItem,
  matchReceiptItem,
  matchAllReceiptItems,
  getHistoricalMatches,
  learnFromConfirmation,
  isScaleLabel,
  type ShorthandMemoryProvider,
  type MemoryHit,
} from "./productMatcher";

// Learning layer — our own shorthand expertise + memory
export {
  normalizeShorthand,
  shorthandSimilarity,
  isLikelyProductLine,
  expandToken,
  extractSize,
  abbreviationCount,
  toChainKey,
  type NormalizedShorthand,
} from "./shorthandNormalizer";
export { createConvexMemoryProvider, createLocalMemoryProvider } from "./memoryProvider";

import type { ParsedReceipt, ProcessingStep, ReceiptItem } from "./types";
import type { ShorthandMemoryProvider } from "./productMatcher";
import { performReceiptOCR } from "./receiptOCR";
import { postprocessReceiptOCR } from "./receiptPostprocess";
import { parseReceiptWithLLM, parseReceiptWithVision, parseReceiptFallback } from "./receiptParser";
import { matchAllReceiptItems } from "./productMatcher";

/**
 * Full receipt processing pipeline
 * 
 * PRIMARY: Vision LLM approach — send image directly to Groq Vision.
 * FALLBACK: PaddleOCR → text → Groq LLM (only if vision fails).
 * 
 * The vision approach is far superior for receipts because:
 * - PaddleOCR was designed for short price tag text, not full receipts
 * - Vision models handle receipt layouts, columns, and faded text natively
 * - Single API call instead of OCR + LLM two-step
 * 
 * @param imageDataUrl - Base64 encoded image
 * @param storeContext - Optional store context for better matching
 * @param onProgress - Progress callback
 */
export async function processReceipt(
  imageDataUrl: string,
  storeContext?: {
    chainName: string;
    storeName: string;
    knownProducts?: Array<{ name: string; upc: string; brand?: string }>;
  },
  onProgress?: (step: ProcessingStep, progress: number) => void,
  /**
   * Learned shorthand memory. When supplied, previously-confirmed lines
   * resolve instantly from our own database instead of hitting OFF — the
   * receipt gets faster and more accurate the more the user shops.
   */
  memory?: ShorthandMemoryProvider
): Promise<ParsedReceipt> {
  let parsedReceipt: ParsedReceipt;

  // Step 1+2 combined: Vision LLM reads image and extracts structured data
  onProgress?.("ocr", 0);
  onProgress?.("ocr", 20);
  
  try {
    // PRIMARY: Send image directly to vision LLM
    onProgress?.("parsing", 0);
    parsedReceipt = await parseReceiptWithVision(imageDataUrl, storeContext);
    console.log("[Receipt] Vision LLM extracted", parsedReceipt.items.length, "items");
    onProgress?.("parsing", 100);
  } catch (visionError) {
    // FALLBACK: If vision fails, try the old OCR → text → LLM pipeline
    console.warn("[Receipt] Vision LLM failed, falling back to OCR pipeline:", visionError);
    
    onProgress?.("ocr", 30);
    const ocrResult = await performReceiptOCR(imageDataUrl);
    onProgress?.("ocr", 100);
    
    const cleanedText = postprocessReceiptOCR(ocrResult.text);
    console.log("[Receipt] Fallback OCR lines:", ocrResult.lines.length, "| cleaned length:", cleanedText.length);
    
    onProgress?.("parsing", 0);
    
    if (!cleanedText || cleanedText.trim().length === 0) {
      console.warn("[Receipt] Fallback OCR returned empty text, using regex fallback");
      parsedReceipt = parseReceiptFallback(
        ocrResult.text,
        ocrResult.lines,
        imageDataUrl,
        ocrResult.processingTimeMs
      );
      parsedReceipt.parseWarnings.push("Vision LLM failed, OCR returned no readable text");
    } else {
      try {
        parsedReceipt = await parseReceiptWithLLM(
          cleanedText,
          ocrResult.lines,
          imageDataUrl,
          ocrResult.processingTimeMs,
          storeContext
        );
        parsedReceipt.parseWarnings.push("Vision LLM failed, used OCR fallback");
      } catch (llmError) {
        console.error("[Receipt] Fallback LLM parsing also failed:", llmError);
        parsedReceipt = parseReceiptFallback(
          cleanedText,
          ocrResult.lines,
          imageDataUrl,
          ocrResult.processingTimeMs
        );
        parsedReceipt.parseWarnings.push("Both vision and text LLM failed, used regex fallback");
      }
    }
    onProgress?.("parsing", 100);
  }
  
  // Step 3: Match products
  onProgress?.("matching", 0);
  const matchedItems = await matchAllReceiptItems(
    parsedReceipt.items,
    (current, total) => {
      onProgress?.("matching", Math.round((current / total) * 100));
    },
    memory,
    parsedReceipt.metadata.storeName || storeContext?.chainName || storeContext?.storeName
  );
  onProgress?.("matching", 100);
  
  // Update receipt with matched items
  parsedReceipt.items = matchedItems;
  
  // Recalculate overall confidence
  const avgConfidence = matchedItems.length > 0
    ? matchedItems.reduce((sum, i) => {
        const score = i.matchConfidence === "high" ? 1 : i.matchConfidence === "medium" ? 0.6 : 0.3;
        return sum + score;
      }, 0) / matchedItems.length
    : 0;
  
  parsedReceipt.overallConfidence = avgConfidence >= 0.8 ? "high" : avgConfidence >= 0.5 ? "medium" : "low";
  
  onProgress?.("finalizing", 100);
  
  return parsedReceipt;
}

/**
 * Create training data from a confirmed receipt
 * This data is used to improve the ML system over time
 */
export function extractTrainingData(
  receipt: ParsedReceipt,
  storeChain?: string
): Array<{
  ocrText: string;
  lineText: string;
  storeChain?: string;
  productName: string;
  price: number;
  quantity: number;
  matchedUpc?: string;
  wasUserCorrected: boolean;
  originalConfidence: "high" | "medium" | "low";
}> {
  return receipt.items
    .filter(item => {
      // Only include items with valid data
      return (
        item.productName &&
        item.totalPrice > 0 &&
        !item.flags.isTaxLine &&
        !item.flags.isSubtotal &&
        !item.flags.isTotal
      );
    })
    .map(item => ({
      ocrText: receipt.rawOcrText,
      lineText: item.rawText,
      storeChain,
      productName: item.userCorrected && item.correctedData?.productName
        ? item.correctedData.productName
        : item.productName,
      price: item.userCorrected && item.correctedData?.price
        ? item.correctedData.price
        : item.totalPrice,
      quantity: item.userCorrected && item.correctedData?.quantity
        ? item.correctedData.quantity
        : item.quantity,
      matchedUpc: item.matchedProduct?.upc || item.correctedData?.selectedProductUpc,
      wasUserCorrected: item.userCorrected,
      originalConfidence: item.matchConfidence,
    }));
}
export { ProductSearchError } from "@/lib/publicSearch";
