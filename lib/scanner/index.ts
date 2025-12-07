// lib/scanner/index.ts

import type { EngineName, ScanKind, ScannerEngine } from "./types";
import { TesseractPriceEngine } from "./tesseractEngine";
import { ScanditBarcodeEngine } from "./scanditEngine";

export * from "./types";

export function createScannerEngine(
  engineName: EngineName,
  kind: ScanKind
): ScannerEngine {
  switch (engineName) {
    case "zxing": {
      // ZXing is no longer supported in this project.
      // If anything still passes "zxing", fail loudly.
      throw new Error("ZXing engine has been removed. Use 'scandit' instead.");
    }
    case "tesseract": {
      return new TesseractPriceEngine();
    }
    case "scandit": {
      return new ScanditBarcodeEngine();
    }
    default: {
      // Exhaustiveness check — if TypeScript complains here,
      // you forgot to handle a new engine.
      const _exhaustive: never = engineName;
      throw new Error(`Unsupported engine: ${_exhaustive}`);
    }
  }
}
