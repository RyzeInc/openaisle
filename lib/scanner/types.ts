// lib/scanner/types.ts

export type ScanKind = "barcode" | "price";

/**
 * Which underlying engine implementation to use.
 * Right now we only use Scandit:
 *  - "scandit"        → barcode capture
 *  - "scandit-label"  → Smart Label price capture
 */
export type EngineName = "scandit" | "scandit-label";

export interface ScanResult {
  kind: ScanKind;
  value: string;
  /**
   * Engine-specific raw object (Scandit barcode, Scandit label, etc.)
   */
  raw?: unknown;
  /**
   * When this result was produced (ms since epoch).
   */
  timestamp: number;
}

/**
 * Options passed to ScannerEngine.start().
 *
 * We support both:
 *  - videoElement: for hand-rolled camera streams
 *  - containerElement: for Scandit DataCaptureView
 *
 * Engines just use what they need.
 */
export interface ScannerStartOptions {
  videoElement?: HTMLVideoElement | null;
  containerElement?: HTMLElement | null;
  kind: ScanKind;
}

/**
 * Unified scanner engine interface.
 */
export interface ScannerEngine {
  start(options: ScannerStartOptions): Promise<void>;
  stop(): Promise<void>;

  onResult(cb: (result: ScanResult) => void): void;
  offResult(cb: (result: ScanResult) => void): void;
}
