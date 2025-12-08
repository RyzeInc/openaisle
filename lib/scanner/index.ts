// lib/scanner/index.ts

import type { EngineName, ScanKind, ScannerEngine } from "./types";
import { ScanditBarcodeEngine } from "./scanditEngine";
import { ScanditLabelPriceEngine } from "./scanditLabelEngine";

export * from "./types";

// Factory to create a scanner engine by name
export function createScannerEngine(
  engineName: EngineName,
  _kind: ScanKind
): ScannerEngine {
  switch (engineName) {
    case "scandit": {
      // Scandit barcode engine (UPCs, etc.)
      return new ScanditBarcodeEngine();
    }
    case "scandit-label": {
      // Scandit label/price engine (stub for now)
      return new ScanditLabelPriceEngine();
    }
    default: {
      // Exhaustiveness check: if TypeScript complains, you forgot a case
      const _exhaustive: never = engineName;
      throw new Error(`Unsupported engine: ${_exhaustive}`);
    }
  }
}
