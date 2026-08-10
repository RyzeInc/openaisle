/**
 * lib/training/recordTrainingData.ts
 * 
 * Integration point: Records training data when user confirms/corrects scan
 * Called after successful price save with information about what model detected vs user correction
 * 
 * Supports dev (ngrok) and production environments
 */

import { InferredPriceData } from "@/lib/priceBasisInference";
import type { ShelfLabelData } from "@/lib/scanner/types";

/**
 * Compare the model's label against the user-corrected label and return the
 * list of fields that actually changed.
 *
 * These corrections are the single most valuable training signal we collect —
 * they mark exactly where the current model is wrong, so a fine-tune can
 * weight them heavily.
 */
export function diffShelfLabels(
  predicted: ShelfLabelData | null | undefined,
  corrected: ShelfLabelData | null | undefined
): string[] {
  if (!predicted || !corrected) return [];
  const fields: string[] = [];

  const cmp = (key: keyof ShelfLabelData) => {
    if (predicted[key] !== corrected[key]) fields.push(key as string);
  };

  cmp("displayPrice");
  cmp("displayBasis");
  cmp("unitPrice");
  cmp("unitBasis");
  cmp("isVariableWeight");
  cmp("sizeText");
  cmp("productName");

  const pPromo = predicted.promo?.text ?? null;
  const cPromo = corrected.promo?.text ?? null;
  if (pPromo !== cPromo) fields.push("promo");

  return fields;
}

/**
 * Get the API base URL for training endpoints
 * Supports:
 * - Browser (same origin)
 * - Native app with ngrok tunneling
 * - Production deployment
 */
function getTrainingApiBaseUrl(): string {
  // Check for ngrok tunnel in env (set via .env.local)
  const ngrokUrl = process.env.NEXT_PUBLIC_NGROK_URL;
  if (ngrokUrl) {
    return ngrokUrl;
  }

  // Check for custom training API URL
  const customUrl = process.env.NEXT_PUBLIC_TRAINING_API_URL;
  if (customUrl) {
    return customUrl;
  }

  // Default: same origin (works in browser)
  return typeof window !== "undefined" ? window.location.origin : "";
}

interface TrainingScanRecord {
  imageBase64: string;
  detectedPrice?: number;
  detectedConfidence?: number;
  correctedPrice?: number;
  userCorrected: boolean;
  storeId?: string;
  barcode?: string;
  modelVersion: string;
  /** Full structured label the model predicted — the real training target. */
  label?: ShelfLabelData | null;
  /** Gold label after user correction. Supersedes `label` for training. */
  correctedLabel?: ShelfLabelData | null;
  /** Which fields the user changed (see diffShelfLabels). */
  correctedFields?: string[];
  scanType?: string;
  provider?: string;
  latencyMs?: number;
  imageWidth?: number;
  imageHeight?: number;
}

/**
 * OPTIMIZATION: Store canvas + metadata, encode base64 only when needed
 * This defers expensive base64 encoding until the async upload begins
 */
interface DeferredTrainingScanRecord {
  canvas: HTMLCanvasElement;  // Not encoded yet
  detectedPrice?: number;
  detectedConfidence?: number;
  correctedPrice?: number;
  userCorrected: boolean;
  storeId?: string;
  barcode?: string;
  modelVersion: string;
}

/**
 * Convert canvas/video frame to base64
 * Used to capture the image that was scanned
 */
export function canvasToBase64(canvas: HTMLCanvasElement): string {
  return canvas.toDataURL("image/jpeg", 0.7).split(",")[1] || "";
}

/**
 * Convert ImageData to base64
 * Used to capture images from scanner results
 */
export function imageDataToBase64(imageData: ImageData): string {
  const canvas = document.createElement("canvas");
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.putImageData(imageData, 0, 0);
  return canvas.toDataURL("image/jpeg", 0.7).split(",")[1] || "";
}

/**
 * Record a training scan to Convex
 * Called after user confirms or corrects a price
 */
export async function recordTrainingData(record: TrainingScanRecord): Promise<boolean> {
  const IS_DEV = process.env.NODE_ENV === "development";
  
  if (IS_DEV) {
    console.log("[Training] Recording training data...", {
      hasImage: !!record.imageBase64,
      imageSize: record.imageBase64?.length ?? 0,
      detectedPrice: record.detectedPrice,
      correctedPrice: record.correctedPrice,
      userCorrected: record.userCorrected,
      barcode: record.barcode,
    });
  }

  try {
    const baseUrl = getTrainingApiBaseUrl();
    const url = `${baseUrl}/api/training/record-scan`;
    
    if (IS_DEV) console.log("[Training] Sending to:", url);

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
          `[Training] Failed to record training data: ${response.status}`,
          errorText
        );
      }
      return false;
    }

    const result = await response.json();
    if (IS_DEV) console.log("✅ [Training] Training data recorded successfully!", result);
    return true;
  } catch (error) {
    if (IS_DEV) console.error("[Training] Error recording training data:", error);
    return false;
  }
}

/**
 * Create a training record when user confirms a price
 * This is called from ScanTab.tsx when price is saved
 */
export function createTrainingScanRecord(params: {
  capturedImage: HTMLCanvasElement | null;  // The image from the camera
  detectedPrice?: number;  // What the model detected
  detectedConfidence?: number;  // Model's confidence
  correctedPrice?: number;  // What user entered (if different from detected)
  storeId?: string;
  barcode?: string;
  inferredPrice?: InferredPriceData;
}): TrainingScanRecord | null {
  // Need at least the image
  if (!params.capturedImage) {
    return null;
  }

  // Determine if user corrected the model
  const detectedPrice = params.detectedPrice;
  const correctedPrice = params.correctedPrice;
  const userCorrected =
    correctedPrice !== undefined && detectedPrice !== undefined
      ? Math.abs(correctedPrice - detectedPrice) > 0.01  // Account for rounding
      : false;

  return {
    imageBase64: canvasToBase64(params.capturedImage),
    detectedPrice: params.detectedPrice,
    detectedConfidence:
      params.detectedConfidence ||
      (typeof params.inferredPrice?.confidence === "number"
        ? params.inferredPrice.confidence
        : undefined),
    correctedPrice: params.correctedPrice,
    userCorrected,
    storeId: params.storeId,
    barcode: params.barcode,
    modelVersion: "v1.0",
  };
}

/**
 * OPTIMIZATION: Create training record WITHOUT encoding base64 yet
 * Defer encoding until async upload begins (saves ~100-200ms on UI thread)
 */
export function createDeferredTrainingScanRecord(params: {
  capturedImage: HTMLCanvasElement | null;
  detectedPrice?: number;
  detectedConfidence?: number;
  correctedPrice?: number;
  storeId?: string;
  barcode?: string;
  inferredPrice?: InferredPriceData;
}): DeferredTrainingScanRecord | null {
  if (!params.capturedImage) {
    return null;
  }

  const detectedPrice = params.detectedPrice;
  const correctedPrice = params.correctedPrice;
  const userCorrected =
    correctedPrice !== undefined && detectedPrice !== undefined
      ? Math.abs(correctedPrice - detectedPrice) > 0.01
      : false;

  return {
    canvas: params.capturedImage,  // Store canvas, don't encode yet
    detectedPrice: params.detectedPrice,
    detectedConfidence:
      params.detectedConfidence ||
      (typeof params.inferredPrice?.confidence === "number"
        ? params.inferredPrice.confidence
        : undefined),
    correctedPrice: params.correctedPrice,
    userCorrected,
    storeId: params.storeId,
    barcode: params.barcode,
    modelVersion: "v1.0",
  };
}

/**
 * Convert deferred record to finalized record with base64 encoding
 * Call this when ready to upload (in async context, not blocking UI)
 */
export function finalizeTrainingScanRecord(deferred: DeferredTrainingScanRecord): TrainingScanRecord {
  return {
    imageBase64: canvasToBase64(deferred.canvas),
    detectedPrice: deferred.detectedPrice,
    detectedConfidence: deferred.detectedConfidence,
    correctedPrice: deferred.correctedPrice,
    userCorrected: deferred.userCorrected,
    storeId: deferred.storeId,
    barcode: deferred.barcode,
    modelVersion: deferred.modelVersion,
  };
}

/**
 * Fire-and-forget async training data recording
 * Accepts ImageData directly and converts internally
 * Used for background capture without blocking UI
 */
export async function recordTrainingDataAsync(params: {
  imageData: ImageData;
  detectedPrice?: number;
  detectedConfidence?: number;
  correctedPrice?: number;
  userCorrected: boolean;
  barcode?: string;
  storeId?: string;
  scanType?: string;
  /** Full structured label from the vision model — the training target. */
  label?: ShelfLabelData | null;
  /** Gold label after the user edited it. */
  correctedLabel?: ShelfLabelData | null;
  provider?: string;
  latencyMs?: number;
}): Promise<boolean> {
  const imageBase64 = imageDataToBase64(params.imageData);

  if (!imageBase64) {
    if (process.env.NODE_ENV === "development") {
      console.warn("[Training] Failed to convert imageData to base64");
    }
    return false;
  }

  return recordTrainingData({
    imageBase64,
    detectedPrice: params.detectedPrice,
    detectedConfidence: params.detectedConfidence,
    correctedPrice: params.correctedPrice,
    userCorrected: params.userCorrected,
    storeId: params.storeId,
    barcode: params.barcode,
    modelVersion: "v1.0",
    label: params.label ?? undefined,
    correctedLabel: params.correctedLabel ?? undefined,
    correctedFields: diffShelfLabels(params.label, params.correctedLabel),
    scanType: params.scanType,
    provider: params.provider,
    latencyMs: params.latencyMs,
    imageWidth: params.imageData.width,
    imageHeight: params.imageData.height,
  });
}

/**
 * Check training data stats
 * Useful for monitoring how much data we've collected
 */
export async function getTrainingStats(): Promise<{
  pendingScans: number;
  pendingCorrections: number;
  readyForTraining: boolean;
  lastScanTime?: number;
} | null> {
  try {
    const baseUrl = getTrainingApiBaseUrl();
    const url = `${baseUrl}/api/training/record-scan`;

    const response = await fetch(url);

    if (!response.ok) {
      return null;
    }

    return await response.json();
  } catch (error) {
    console.error("Error fetching training stats:", error);
    return null;
  }
}
