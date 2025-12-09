// lib/scanner/zxingEngine.ts
//
// Stub implementation of ZXingBarcodeEngine.
// We no longer use ZXing now that barcode scanning is powered by Scandit,
// but this class is kept so older imports/types still compile.

import type {
  ScannerEngine,
  ScannerStartOptions,
  ScanResult,
} from "./types";

export class ZXingBarcodeEngine implements ScannerEngine {
  private listener: ((result: ScanResult) => void) | null = null;

  onResult(cb: (result: ScanResult) => void): void {
    this.listener = cb;
  }

  offResult(cb: (result: ScanResult) => void): void {
    if (this.listener === cb) {
      this.listener = null;
    }
  }

  // We don’t actually start any ZXing logic anymore.
  async start(_options: ScannerStartOptions): Promise<void> {
    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[ZXingBarcodeEngine] start() called, but ZXing is now disabled in favor of Scandit."
      );
    }
  }

  async stop(): Promise<void> {
    // Nothing to clean up in the stub.
    this.listener = null;
  }
}
