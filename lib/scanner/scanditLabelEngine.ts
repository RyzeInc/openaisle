// lib/scanner/scanditLabelEngine.ts

import type {
  ScannerEngine,
  ScannerStartOptions,
  ScanResult,
} from "./types";

/**
 * Placeholder engine for Scandit-based price/label capture.
 *
 * Right now this just satisfies the ScannerEngine interface so the
 * app compiles and runs. In a follow-up step we will:
 * - hook this up to @scandit/web-datacapture-label
 * - configure Smart Label Capture for price labels
 * - emit real { kind: "price" } ScanResult objects.
 */
export class ScanditLabelPriceEngine implements ScannerEngine {
  private listener: ((res: ScanResult) => void) | null = null;
  private running = false;

  onResult(cb: (res: ScanResult) => void): void {
    this.listener = cb;
  }

  offResult(cb: (res: ScanResult) => void): void {
    if (this.listener === cb) {
      this.listener = null;
    }
  }

  async start(_options: ScannerStartOptions): Promise<void> {
    this.running = true;

    if (process.env.NODE_ENV === "development") {
      console.warn(
        "[ScanditLabelPriceEngine] start() called – label capture not wired yet; no price results will be emitted."
      );
    }

    // When we implement real Smart Label Capture, this is where we will:
    // - configure LabelCapture
    // - listen for captured labels
    // - call this.listener({ kind: 'price', value, raw, timestamp }) when we see a price.
  }

  async stop(): Promise<void> {
    this.running = false;
    // When we add real Scandit label capture, we will:
    // - disable the mode
    // - turn off any listeners
  }
}
