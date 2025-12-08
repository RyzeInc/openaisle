// lib/scanner/types.ts

// What kinds of things we scan in OpenAisle right now
export type ScanKind = "barcode" | "price";

// Which engines we support
export type EngineName = "scandit" | "scandit-label";

// Options passed into any scanner engine when starting
export interface ScannerStartOptions {
  // This can be either:
  // - a <video> element (older flow)
  // - a container <div> that Scandit owns and renders into (new flow)
  videoElement: HTMLVideoElement | HTMLElement;
  kind: ScanKind;
}

// Unified scan result all engines must emit
export interface ScanResult {
  kind: ScanKind;
  value: string;
  raw?: unknown;
  timestamp: number;
}

// Common interface all scanner engines must implement
export interface ScannerEngine {
  start(options: ScannerStartOptions): Promise<void>;
  stop(): Promise<void>;
  onResult(cb: (result: ScanResult) => void): void;
  offResult(cb: (result: ScanResult) => void): void;
}
