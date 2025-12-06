// lib/scanner/index.ts

import type { EngineName, ScanKind, ScannerEngine } from "./types";
import { ZXingBarcodeEngine } from "./zxingEngine";
import { TesseractPriceEngine } from "./tesseractEngine";
import { ScanditPlaceholderEngine } from "./scanditEngine";

export * from "./types";

export function createScannerEngine(
  engineName: EngineName,
  kind: ScanKind
): ScannerEngine {
  switch (engineName) {
    case "zxing": {
      return new ZXingBarcodeEngine();
    }
    case "tesseract": {
      return new TesseractPriceEngine();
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
