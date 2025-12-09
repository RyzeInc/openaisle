// lib/scanner/index.ts

import type { EngineName, ScanKind, ScannerEngine } from "./types";
import { ScanditBarcodeEngine } from "./scanditEngine";
import { ScanditLabelPriceEngine } from "./scanditLabelEngine";

export * from "./types";

/**
 * Engine factory.
 *
 * Right now we only support:
 *  - "scandit"       → barcode scanning
 *  - "scandit-label" → Smart Label price capture
 */
export function createScannerEngine(
  engineName: EngineName,
  kind: ScanKind
): ScannerEngine {
  switch (engineName) {
    case "scandit": {
      return new ScanditBarcodeEngine();
    }
    case "scandit-label": {
      return new ScanditLabelPriceEngine();
    }
    default: {
      const _exhaustive: never = engineName;
      throw new Error(`Unsupported engine: ${_exhaustive}`);
    }
  }
}