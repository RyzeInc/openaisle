// lib/ml/scanIntegration.ts
//
// Integration wrapper for using local vision models in ScanTab
// Provides option to use local inference or fallback to existing engines

import { visionPipeline, dataCollector } from "./index";
import type { ScanResult } from "../scanner/types";

/**
 * Use local vision models for price extraction
 * Can be swapped with existing TesseractTurboPriceEngine
 */
export class LocalVisionPriceScanner {
  private initialized = false;
  private resultHandlers = new Set<(result: ScanResult) => void>();

  async start(): Promise<void> {
    console.log("[LocalVision] Starting local vision model inference...");
    this.initialized = true;

    // Models are preloaded on first access
    // This is a placeholder - actual integration would happen in processFrame
  }

  async processFrame(videoElement: HTMLVideoElement): Promise<void> {
    if (!this.initialized) return;

    try {
      // Capture canvas from video element
      const canvas = document.createElement("canvas");
      canvas.width = videoElement.videoWidth;
      canvas.height = videoElement.videoHeight;

      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(videoElement, 0, 0);

      // Run local vision pipeline
      const result = await visionPipeline.analyzePriceTag(canvas);

      // Collect training data
      canvas.toBlob(async (blob) => {
        if (blob) {
          await dataCollector.recordScan(result, blob, "current-store");
        }
      });

      // Emit result to handlers
      const scanResult: ScanResult = {
        kind: "price",
        value: result.totalPrice,
        confidence: result.confidence * 100, // Convert to 0-100 scale
        timestamp: Date.now(),
        priceData: {
          displayPrice: result.totalPrice,
          unitPrice: result.unitPrice,
          unitBasis: result.unitBasis,
          promoText: null,
        },
        boundingBox: result.detectionBox,
        latencyMs: result.metrics.totalLatency,
      };

      this.resultHandlers.forEach((h) => h(scanResult));
    } catch (err) {
      console.error("[LocalVision] Processing error:", err);
    }
  }

  stop(): void {
    this.initialized = false;
  }

  onResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.add(handler);
  }

  offResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.delete(handler);
  }
}

/**
 * Feature flag: Whether to use local vision models
 * Can be toggled in settings or via environment variable
 */
export const USE_LOCAL_VISION = process.env.NEXT_PUBLIC_USE_LOCAL_VISION === "true";

/**
 * Create price scanner based on configuration
 */
export async function createPriceScanner() {
  if (USE_LOCAL_VISION) {
    console.log("[ScanIntegration] Using LOCAL VISION models");
    return new LocalVisionPriceScanner();
  } else {
    console.log("[ScanIntegration] Using TESSERACT models (fallback)");
    // Fallback to existing TesseractTurboPriceEngine
    const { createScannerEngine } = await import("../scanner");
    return createScannerEngine("tesseract-turbo");
  }
}
