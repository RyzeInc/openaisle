/**
 * lib/training/recordReceiptTraining.ts
 *
 * Receipt ML Training System - Mirror of shelf tag/price tag training
 * Records receipt images and extracted data for receipt parsing ML model improvement
 *
 * The receipt training pipeline:
 * 1. User captures/uploads receipt image
 * 2. LLM extracts structured data (products, prices, etc.)
 * 3. User can correct/verify extracted data
 * 4. Both image and structured data stored for training
 * 5. Used to improve receipt parsing accuracy
 */

/**
 * Extracted receipt data from LLM parsing
 */
export interface ExtractedReceiptData {
  // Store information
  storeName?: string;
  storeAddress?: string;
  receiptDate?: string;
  receiptTime?: string;
  receiptNumber?: string;

  // Line items
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number; // in cents
    totalPrice: number; // in cents
    category?: string;
    barcode?: string;
  }>;

  // Totals
  subtotal: number; // in cents
  tax?: number; // in cents
  discount?: number; // in cents
  total: number; // in cents

  // Metadata
  confidence: number; // 0-1 confidence score from LLM
  extractionModel: string; // "claude-haiku" or similar
  rawOcrText?: string; // Raw text before LLM parsing
}

/**
 * User-corrected receipt data for training
 */
export interface CorrectedReceiptData {
  // Corrected items (user can modify extracted data)
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
    category?: string;
    barcode?: string;
  }>;

  // Corrected totals
  subtotal: number;
  tax?: number;
  discount?: number;
  total: number;

  // Flag what user corrected
  userCorrectedItems: boolean;
  userCorrectedTotals: boolean;
  userCorrectedMetadata: boolean;
}

/**
 * Receipt training record stored in DB
 */
export interface ReceiptTrainingRecord {
  imageBase64: string;

  // LLM extraction (what the model detected)
  extractedData: ExtractedReceiptData;

  // User correction (if different from extracted)
  correctedData?: CorrectedReceiptData;
  userCorrected: boolean;

  // Context
  storeId?: string;
  userId?: string;

  // Metadata
  modelVersion: string;
  timestamp: number;
  rawReceiptImage?: string; // For debugging
}

/**
 * Get the API base URL for receipt training endpoints
 */
function getReceiptTrainingApiBaseUrl(): string {
  const ngrokUrl = process.env.NEXT_PUBLIC_NGROK_URL;
  if (ngrokUrl) return ngrokUrl;

  const customUrl = process.env.NEXT_PUBLIC_TRAINING_API_URL;
  if (customUrl) return customUrl;

  return typeof window !== "undefined" ? window.location.origin : "";
}

/**
 * Record receipt training data to backend
 * Called after user confirms/corrects receipt extraction
 */
export async function recordReceiptTrainingData(
  record: ReceiptTrainingRecord
): Promise<boolean> {
  const IS_DEV = process.env.NODE_ENV === "development";

  if (IS_DEV) {
    console.log("[ReceiptTraining] Recording receipt training data...", {
      hasImage: !!record.imageBase64,
      lineItems: record.extractedData.lineItems.length,
      userCorrected: record.userCorrected,
      storeId: record.storeId,
    });
  }

  try {
    const baseUrl = getReceiptTrainingApiBaseUrl();
    const url = `${baseUrl}/api/training/record-receipt`;

    if (IS_DEV) console.log("[ReceiptTraining] Sending to:", url);

    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(record),
    });

    if (!response.ok) {
      const errorText = await response.text();
      if (IS_DEV) {
        console.warn(
          `[ReceiptTraining] Failed to record: ${response.status}`,
          errorText
        );
      }
      return false;
    }

    const result = await response.json();
    if (IS_DEV) console.log("✅ [ReceiptTraining] Recorded successfully!", result);
    return true;
  } catch (error) {
    if (IS_DEV) console.error("[ReceiptTraining] Error recording:", error);
    return false;
  }
}

/**
 * Convert canvas/image to base64 for receipt training
 */
export function canvasToBase64(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL("image/jpeg", 0.8).split(",")[1] || "";
}

/**
 * Create a receipt training record
 */
export function createReceiptTrainingRecord(params: {
  image: HTMLCanvasElement | string; // Canvas or base64 string
  extractedData: ExtractedReceiptData;
  correctedData?: CorrectedReceiptData;
  storeId?: string;
  userId?: string;
}): ReceiptTrainingRecord {
  const imageBase64 =
    typeof params.image === "string" ? params.image : canvasToBase64(params.image);

  return {
    imageBase64,
    extractedData: params.extractedData,
    correctedData: params.correctedData,
    userCorrected: !!params.correctedData,
    storeId: params.storeId,
    userId: params.userId,
    modelVersion: "claude-haiku-4.5",
    timestamp: Date.now(),
  };
}

/**
 * Deferred receipt training record (for async processing)
 * Stores canvas reference instead of encoding immediately
 */
export interface DeferredReceiptTrainingRecord {
  canvas: HTMLCanvasElement;
  extractedData: ExtractedReceiptData;
  correctedData?: CorrectedReceiptData;
  storeId?: string;
  userId?: string;
}

/**
 * Convert deferred record to full record (with base64 encoding)
 */
export function finalizeDeferredReceiptRecord(
  deferred: DeferredReceiptTrainingRecord
): ReceiptTrainingRecord {
  return {
    imageBase64: canvasToBase64(deferred.canvas),
    extractedData: deferred.extractedData,
    correctedData: deferred.correctedData,
    userCorrected: !!deferred.correctedData,
    storeId: deferred.storeId,
    userId: deferred.userId,
    modelVersion: "claude-haiku-4.5",
    timestamp: Date.now(),
  };
}

/**
 * Async helper to create deferred record and record it
 */
export async function recordDeferredReceiptTraining(
  record: DeferredReceiptTrainingRecord
): Promise<boolean> {
  const fullRecord = finalizeDeferredReceiptRecord(record);
  return recordReceiptTrainingData(fullRecord);
}
