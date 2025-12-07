// lib/scanner/types.ts

// What kinds of scans we support
export type ScanKind = "barcode" | "price";

// Result from any engine
export interface ScanResult {
  kind: ScanKind;
  value: string;
  raw?: unknown;
  timestamp: number;
}

// All engine names your factory supports
export type EngineName = "zxing" | "tesseract" | "scandit";

// Minimal interface that all engines implement
export interface ScannerEngine {
  start(opts: { videoElement: HTMLVideoElement; kind: ScanKind }): Promise<void>;
  stop(): Promise<void>;
  onResult(cb: (result: ScanResult) => void): void;
  offResult(cb: (result: ScanResult) => void): void;
}
