// lib/scanner/types.ts

import type { LightingProfile } from "./lowLightOptimizations";

export type ScanKind = "barcode" | "price" | "failed-price-extraction" | "empty-ocr" | "error";

/**
 * Extracted price data from a shelf tag.
 * Supports both main display price and unit price extraction.
 */
export interface ExtractedPriceData {
  /** Main display price (e.g., "3.99" from "$3.99") */
  displayPrice: string | null;
  /** Unit price if found (e.g., "0.2494" from "$0.2494 PER OUNCE") */
  unitPrice: string | null;
  /** Unit basis if found (e.g., "oz", "lb", "ea") */
  unitBasis: string | null;
  /** Promotion info if detected (e.g., "2 for $5") */
  promoText: string | null;
}

/**
 * Bounding box for detected content (normalized 0-1 coordinates)
 */
export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Region of Interest for tracking detected content across frames
 */
export interface ROITracker {
  /** Last known bounding box */
  box: BoundingBox | null;
  /** Confidence in the tracking (0-1) */
  confidence: number;
  /** Frame count since last detection */
  framesSinceDetection: number;
  /** Value being tracked */
  trackedValue: string | null;
}

/**
 * Performance metrics for scanner engines
 */
export interface ScannerMetrics {
  /** Frames processed per second */
  fps: number;
  /** Successful decodes per second */
  decodesPerSecond: number;
  /** Average decode latency in ms */
  avgDecodeLatencyMs: number;
  /** Frames currently in processing pipeline */
  pipelineDepth: number;
  /** Current camera resolution */
  resolution: { width: number; height: number };
}

export interface ScanResult {
  kind: ScanKind;
  /** Parsed value, e.g. UPC ("012345678905") or price ("3.49"), empty on failures */
  value: string;
  /** Raw library-specific payload (ZXing/Tesseract/Scandit) if you want to inspect it */
  raw?: unknown;
  /** 0-1 or 0-100 depending on engine; treat as "hint", not gospel */
  confidence?: number;
  /** When this result was produced (ms since epoch) */
  timestamp: number;
  /** Extended price data for price scans (main price + unit price) */
  priceData?: ExtractedPriceData;
  /** Bounding box of detected content (normalized 0-1) */
  boundingBox?: BoundingBox;
  /** Processing latency for this frame in ms */
  latencyMs?: number;
  /** Lighting conditions detected during preprocessing */
  lightingProfile?: LightingProfile;
  /** Cropped image data from the scan (for ML training - captured for ALL scans) */
  imageData?: ImageData;
  /** Error message if scan failed */
  error?: string;
}

/**
 * High-performance scanner options
 */
export interface HighPerformanceOptions {
  /** Target scans per second (default: 4) */
  targetScansPerSecond?: number;
  /** Enable ROI tracking to focus on likely barcode/price zones */
  enableROITracking?: boolean;
  /** Enable multi-frame fusion for motion blur compensation */
  enableMultiFrameFusion?: boolean;
  /** Number of frames to fuse (default: 3) */
  fusionFrameCount?: number;
  /** Enable speculative decoding (start decode before full stabilization) */
  enableSpeculativeDecoding?: boolean;
  /** Pipeline depth - how many frames can be in-flight simultaneously */
  pipelineDepth?: number;
  /** Prefer native resolution (up to device max) */
  preferNativeResolution?: boolean;
}

export interface ScannerStartOptions {
  /** The <video> element showing the live camera feed */
  videoElement: HTMLVideoElement;
  /** What we're trying to detect on this run */
  kind: ScanKind;
  /** High-performance scanning options */
  highPerformance?: HighPerformanceOptions;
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

  /**
   * Get current performance metrics (optional, not all engines support this)
   */
  getMetrics?(): ScannerMetrics;

  /**
   * Manual capture trigger (optional, for capture-button mode).
   * Used by API-based engines (Safari/iOS) to avoid rate limits.
   * Returns true if capture started, false if busy/unavailable.
   */
  captureNow?(): Promise<boolean>;

  /**
   * Whether this engine uses capture-button mode instead of continuous scanning.
   * UI should show a capture button when true.
   */
  readonly useCaptureButton?: boolean;

  /**
   * Get the last captured image data (for training data collection).
   */
  getLastCapturedImage?(): ImageData | null;
}

export type EngineName = "zxing" | "zxing-turbo" | "tesseract" | "tesseract-turbo" | "paddleocr" | "scandit-placeholder";
