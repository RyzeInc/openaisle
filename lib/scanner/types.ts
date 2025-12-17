// lib/scanner/types.ts

export type ScanKind = "barcode" | "price";

export interface ScanResult {
  kind: ScanKind;
  /** Parsed value, e.g. UPC ("012345678905") or price ("3.49") */
  value: string;
  /** Raw library-specific payload (ZXing/Tesseract/Scandit) if you want to inspect it */
  raw?: unknown;
  /** 0-1 or 0-100 depending on engine; treat as "hint", not gospel */
  confidence?: number;
  /** When this result was produced (ms since epoch) */
  timestamp: number;
}

export interface ScannerStartOptions {
  /** The <video> element showing the live camera feed */
  videoElement: HTMLVideoElement;
  /** What we’re trying to detect on this run */
  kind: ScanKind;
}

/**
 * Minimal engine interface that all scanners (ZXing, Tesseract, Scandit)
 * must implement. Your React components & state machine only depend on this.
 */
export interface ScannerEngine {
  /** Initialize any internal resources and start scanning frames. */
  start(options: ScannerStartOptions): Promise<void>;

  /**
   * Stop scanning and release resources.
   * Must be safe to call multiple times.
   */
  stop(): void;

  /**
   * Subscribe to results. Engine calls handler whenever it detects something.
   * Caller is responsible for debouncing / stabilization / lock-in.
   */
  onResult(handler: (result: ScanResult) => void): void;

  /**
   * Unsubscribe a handler registered with onResult.
   */
  offResult(handler: (result: ScanResult) => void): void;
}

export type EngineName = "zxing" | "tesseract" | "scandit-placeholder";
