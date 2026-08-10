// lib/scanner/index.ts

import type { EngineName, ScannerEngine } from "./types";
import { ZXingBarcodeEngine } from "./zxingEngine";
import { ZXingTurboBarcodeEngine } from "./zxingTurboEngine";
import { TesseractPriceEngine } from "./tesseractEngine";
import { TesseractTurboPriceEngine } from "./tesseractTurboEngine";
import { PaddleOCREngine } from "./paddleOCREngine";
import { VisionPriceEngine } from "./visionPriceEngine";
import { ScanditPlaceholderEngine } from "./scanditEngine";

export * from "./types";
export * from "./framePipeline";
export { ZXingTurboBarcodeEngine } from "./zxingTurboEngine";
export { TesseractTurboPriceEngine } from "./tesseractTurboEngine";
export { PaddleOCREngine } from "./paddleOCREngine";
export { VisionPriceEngine } from "./visionPriceEngine";

/**
 * Create a scanner engine by name.
 * 
 * Available engines:
 * - "zxing": Standard barcode scanner (30fps, ~1-2 decodes/sec)
 * - "zxing-turbo": High-performance barcode scanner (60fps, 4+ decodes/sec)
 * - "tesseract": Standard OCR price scanner (2 scans/sec)
 * - "tesseract-turbo": High-performance OCR scanner (4+ scans/sec)
 * - "paddleocr": PaddleOCR ONNX-based price scanner (deprecated; unreliable)
 * - "vision-price": Vision-LLM shelf-label reader (all devices, capture-button)
 * - "scandit-placeholder": Placeholder for future Scandit integration
 */
export function createScannerEngine(engineName: EngineName): ScannerEngine {
  switch (engineName) {
    case "zxing": {
      return new ZXingBarcodeEngine();
    }
    case "zxing-turbo": {
      return new ZXingTurboBarcodeEngine();
    }
    case "tesseract": {
      return new TesseractPriceEngine();
    }
    case "tesseract-turbo": {
      return new TesseractTurboPriceEngine();
    }
    case "paddleocr": {
      return new PaddleOCREngine();
    }
    case "vision-price": {
      return new VisionPriceEngine();
    }
    case "scandit-placeholder": {
      return new ScanditPlaceholderEngine();
    }
    default: {
      // Exhaustiveness check — if TypeScript complains here, you forgot to handle a new engine.
      const _exhaustive: never = engineName;
      throw new Error(`Unsupported engine: ${_exhaustive}`);
    }
  }
}

/**
 * Get the recommended high-performance engine for a scan kind.
 * These engines use pipelined processing for 4+ scans/second.
 */
export function createTurboEngine(kind: "barcode" | "price"): ScannerEngine {
  return kind === "barcode" 
    ? new ZXingTurboBarcodeEngine()
    : new TesseractTurboPriceEngine();
}
