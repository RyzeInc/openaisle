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
export { ReaderError, parseReceiptWithLLM, parseReceiptWithVision, parseReceiptFallback, resizeImageForVision, countUnits } from "./receiptParser";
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
import { parseReceiptWithVision, ReaderError } from "./receiptParser";
import { matchAllReceiptItems } from "./productMatcher";

/**
 * Reads a photo of a receipt, then finds the product for each line.
 *
 * Throws a `ReaderError` when the photo can't be read. Guessing at the lines
 * some other way only gives the shopper a list of nonsense to clean up.
 *
 * @param storeContext - The store that was picked, as a hint for the reader
 * @param memoryFor - Matches confirmed before, for the store named on the receipt
 */
export async function processReceipt(
  imageDataUrl: string,
  storeContext?: {
    chainName: string;
    storeName: string;
    knownProducts?: Array<{ name: string; upc: string; brand?: string }>;
  },
  onProgress?: (step: ProcessingStep, progress: number) => void,
  memoryFor?: (storeName: string | null) => ShorthandMemoryProvider
): Promise<ParsedReceipt> {
  onProgress?.("parsing", 0);
  const read = () => parseReceiptWithVision(imageDataUrl, storeContext);
  const parsedReceipt = await read().catch(async (err: unknown) => {
    if (err instanceof ReaderError && (err.settled || !navigator.onLine)) throw err;
    console.warn("[Receipt] the reader failed, trying once more:", err);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    return read();
  });
  onProgress?.("parsing", 100);

  // Step 3: Match products
  onProgress?.("matching", 0);
  const matchedItems = await matchAllReceiptItems(
    parsedReceipt.items,
    (current, total) => {
      onProgress?.("matching", Math.round((current / total) * 100));
    },
    memoryFor?.(parsedReceipt.metadata.storeName),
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
