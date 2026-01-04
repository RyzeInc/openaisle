// lib/scanner/scanditEngine.ts

import type {
  ScanResult,
  ScannerEngine,
  ScannerStartOptions,
} from "./types";

/**
 * Placeholder implementation for Scandit.
 * This lets the rest of your app compile against a future ScanditEngine
 * without needing the actual SDK yet.
 */
export class ScanditPlaceholderEngine implements ScannerEngine {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async start(_options: ScannerStartOptions): Promise<void> {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        "[ScanditPlaceholderEngine] Scandit SDK not integrated yet. " +
          "This engine is a placeholder."
      );
    }
  }

  stop(): void {
    // nothing
  }

  onResult(_handler: (result: ScanResult) => void): void {
    // mark param as used to avoid unused-var warnings
    void _handler;
  }

  offResult(_handler: (result: ScanResult) => void): void {
    void _handler;
  }
}
