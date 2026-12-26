// lib/scanner/types.ts

import type { LightingProfile } from "./lowLightOptimizations";
import type { BarcodeOutline } from "./barcodeOutline";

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
 * How the tag was physically produced. ESL (electronic shelf label) tags are
 * small, glossy, and often photographed at an angle — worth knowing because
 * they carry a QR/barcode that is far more reliable than OCR at that size.
 */
export type LabelFormat = "paper" | "esl" | "handwritten" | "unknown";

/**
 * Retail tag classification, derived from the printed callout.
 * Drives UI treatment and lets us reason about price validity.
 */
export type TagType =
  | "regular"
  | "sale"
  | "clearance"
  | "rollback"
  | "price_drop"
  | "new"
  | "seasonal_find"
  | "fan_favorite"
  | "multibuy"
  | "unknown";

/** Planogram placement printed on Walmart-style tags: "FAC 1 CAP 6". */
export interface PlanogramInfo {
  /** Facings allocated to this product. */
  facing: number | null;
  /** Shelf capacity in units. */
  capacity: number | null;
}

/**
 * Nutrition callout panel some chains attach to the shelf tag
 * (e.g. the "better choice" / Guiding Stars style green panel).
 */
export interface NutritionCallout {
  program: string | null;      // "better choice", "guiding stars", …
  servingSize: string | null;  // "1 1/4 Cup(s)"
  calories: number | null;
  sugarG: number | null;
  sodiumMg: number | null;
  fiberG: number | null;
  satFatG: number | null;
}

/**
 * Rich shelf-label understanding returned by the vision model.
 * Captures every price form present on a tag (any, all, or one).
 *
 * Fields below the core pricing block are OPTIONAL: they appear on some
 * chains' tags and not others, and older stored labels predate them. Treat a
 * missing field as "not printed on this tag", never as zero.
 */
export interface ShelfLabelData {
  /** The big/main price printed on the tag (dollars), e.g. 3.99 */
  displayPrice: number | null;
  /** What the display price is per: each|lb|oz|fl_oz|ct|100ct|kg|g */
  displayBasis: string | null;
  /** The smaller legally-required unit price (dollars), e.g. 0.19 */
  unitPrice: number | null;
  /** Unit basis for the unit price: oz|lb|fl_oz|ct|100ct|kg|g|each */
  unitBasis: string | null;
  /** True for produce/meat/deli sold by weight */
  isVariableWeight: boolean;
  /** Package size as printed, e.g. "18.8 oz" */
  sizeText: string | null;
  /** Promotion details if any */
  promo: {
    type: string | null; // multibuy|sale|bogo|coupon
    text: string | null;
    quantity: number | null;
    totalPrice: number | null;
    effectiveEach: number | null;
    /** "Buy 1 Get 1 Free": buy 1, get 1, 100% off the ones you get. */
    buyQuantity?: number | null;
    getQuantity?: number | null;
    percentOff?: number | null;
    /** What it takes to get the deal: "Must buy 2", "With card". */
    condition?: string | null;
    /** Needs a card, membership, app or coupon. */
    memberOnly?: boolean;
  } | null;
  /** Product name printed on the tag */
  productName: string | null;
  /** Model confidence in displayPrice (0-1) */
  confidence: number;

  // ── Price history & savings ────────────────────────────────────────────
  /** Previous/regular price: "Was $2.69", "WAS $24.96". */
  wasPrice?: number | null;
  /** Printed savings amount: the 3.96 in "SAVE 3.96 ON 2". */
  savingsAmount?: number | null;
  /** Quantity the savings applies to: the 2 in "SAVE 3.96 ON 2". */
  savingsQuantity?: number | null;
  /** "lb" for "SAVE 4.99 LB". */
  savingsBasis?: string | null;
  /** "SAVE UP TO 3.96": the most, not the amount for this product. */
  savingsUpTo?: boolean;

  // ── Product identity ───────────────────────────────────────────────────
  brand?: string | null;
  /** Items inside one package: the 6 in "6-pk. 16-oz bot.". */
  packCount?: number | null;
  /**
   * Alternate sizes the tag price covers: "10.7 or 12-oz pkg." →
   * ["10.7 oz", "12 oz"]. Critical for matching — the same sign can price
   * several pack sizes.
   */
  sizeAlternatives?: string[];
  /**
   * Other products this sign also covers: "or Velveeta Cheese Slices,
   * 16-oz pkg.". One tag can legitimately price multiple items.
   */
  secondaryItems?: string[];

  // ── Codes printed on the tag ───────────────────────────────────────────
  /** Store/chain item number: ALDI "5601", Kroger "71116", Walmart "3080". */
  sku?: string | null;
  /** Product code as printed, often partial, e.g. "UPC 0530". Not a scan. */
  upcFragment?: string | null;
  /** Who supplies it and their number for it: "UNFI 2643583". */
  distributor?: string | null;
  distributorItemNumber?: string | null;
  /** Packages in a shipping case: the 12 in "12/CS". */
  casePack?: number | null;
  /** A scannable 1D barcode is present on the tag itself. */
  barcodePresent?: boolean;
  /** A QR / 2D code is present — usually far easier to read than the text. */
  qrPresent?: boolean;

  // ── Retail operations metadata ─────────────────────────────────────────
  retailer?: string | null;
  /** Store number printed on the sign (Kroger footer "1218"). */
  storeNumber?: string | null;
  /** Department code: GROC, MEA, DEL, BAK, PRO, DIS, … */
  department?: string | null;
  /** Print-batch sequence number, e.g. Kroger "(1557)". */
  batchNumber?: string | null;
  /** When the ad starts. Kroger prints MMDD ("0401"); normalize to ISO. */
  adStartDate?: string | null;
  /** Expiry printed on clearance/seasonal tags ("05/07/2025"). */
  priceValidUntil?: string | null;
  /** The lone date in the small print: when the tag was printed. */
  printDate?: string | null;
  /** "FAC 1 CAP 6" — facings and shelf capacity. */
  planogram?: PlanogramInfo | null;

  // ── Tag classification ─────────────────────────────────────────────────
  tagType?: TagType | null;
  labelFormat?: LabelFormat | null;
  /** Raw callout text as printed: ["PRICE DROPS"], ["ROLLBACK"], ["NEW!"]. */
  badges?: string[];
  /** "QUANTITY LIMITS PER HOUSEHOLD APPLY", "Limit 4". */
  quantityLimit?: string | null;
  /** "Gluten Free", "Kosher", "Organic". */
  dietaryLabels?: string[];
  /** Anything else about the product or price: "97% fat free". */
  otherText?: string[];

  // ── Nutrition callout panel ────────────────────────────────────────────
  nutritionCallout?: NutritionCallout | null;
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
  /** Rich shelf-label understanding from the vision model (all price forms) */
  label?: ShelfLabelData;
  /** Bounding box of detected content (normalized 0-1) */
  boundingBox?: BoundingBox;
  /** Where a barcode was found, in camera-frame pixels */
  frameRect?: { x: number; y: number; w: number; h: number };
  /** The barcode's full outline, tilt included, in camera-frame pixels */
  outline?: BarcodeOutline;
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
  /** The on-screen focus box. Only what's inside it is scanned. */
  getFocusElement?: () => HTMLElement | null;
  /** Return false to pause decoding while the camera stays on. */
  shouldDecode?: () => boolean;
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

export type EngineName = "zxing" | "zxing-turbo" | "tesseract" | "tesseract-turbo" | "paddleocr" | "vision-price" | "scandit-placeholder";
