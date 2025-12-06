// lib/scanner/zxingEngine.ts

import type {
  ScanResult,
  ScannerEngine,
  ScannerStartOptions,
} from "./types";
import type { IScannerControls } from "@zxing/browser";

type ZXingModule = typeof import("@zxing/browser");

export class ZXingBarcodeEngine implements ScannerEngine {
  private zxing: ZXingModule | null = null;
  private controls: IScannerControls | null = null;
  private resultHandlers = new Set<(result: ScanResult) => void>();
  private running = false;

  private async ensureZXingLoaded(): Promise<ZXingModule> {
    if (!this.zxing) {
      this.zxing = await import("@zxing/browser");
    }
    return this.zxing;
  }

  async start(options: ScannerStartOptions): Promise<void> {
    const { kind, videoElement } = options;

    if (kind !== "barcode") {
      // ZXing is barcode-only in this setup; ignore price OCR requests.
      return;
    }

    if (this.running) return;
    this.running = true;

    const zxing = await this.ensureZXingLoaded();

    const reader = new zxing.BrowserMultiFormatReader();

    this.controls = await reader.decodeFromVideoDevice(
      undefined, // <-- use undefined instead of null to satisfy TS
      videoElement,
      (result, error, controls) => {
        // Save controls so we can stop later even if start() hasn't finished.
        if (!this.controls && controls) {
          this.controls = controls;
        }

        if (result) {
          const text = result.getText();
          if (!text) return;

          const scanResult: ScanResult = {
            kind: "barcode",
            value: text,
            raw: result,
            confidence: undefined, // ZXing browser API doesn't expose confidence
            timestamp: Date.now(),
          };

          this.resultHandlers.forEach((handler) => handler(scanResult));
        }

        // Ignore errors in normal flow — user might move camera, etc.
        void error; // avoid unused variable warnings if you have noUnusedLocals on
      }
    );
  }

  stop(): void {
    this.running = false;

    if (this.controls) {
      this.controls.stop();
      this.controls = null;
    }
  }

  onResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.add(handler);
  }

  offResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.delete(handler);
  }
}
