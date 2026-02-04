// lib/scanner/tesseractTurboEngine.ts
//
// High-performance OCR engine using Tesseract.js with:
// - Pipelined frame processing (multiple OCR operations in-flight)
// - Worker pool for parallel OCR
// - ROI tracking to focus on detected price zones
// - Native resolution camera capture
// - Target: 4+ successful reads per second (240+/min)
//
// Key optimizations:
// - Pre-initialized worker pool (no cold-start delay)
// - ROI tracking narrows OCR to relevant regions
// - Image preprocessing optimized for price tags
// - Parallel processing with multiple workers

import type {
  BoundingBox,
  ExtractedPriceData,
  HighPerformanceOptions,
  ScannerEngine,
  ScannerMetrics,
  ScannerStartOptions,
  ScanResult,
} from "./types";
import {
  CapturedFrame,
  FramePipeline,
  getHighPerformanceConstraints,
} from "./framePipeline";

type TesseractModule = typeof import("tesseract.js");

/**
 * Default high-performance options for OCR scanning
 */
const DEFAULT_HP_OPTIONS: Required<HighPerformanceOptions> = {
  targetScansPerSecond: 4,
  enableROITracking: true,
  enableMultiFrameFusion: true, // Helps with motion blur on price tags
  fusionFrameCount: 2,
  enableSpeculativeDecoding: true,
  pipelineDepth: 2, // OCR is heavier, use fewer parallel workers
  preferNativeResolution: true,
};

/**
 * Tesseract worker wrapper for pool management
 */
interface TesseractWorker {
  worker: Awaited<ReturnType<TesseractModule["createWorker"]>>;
  busy: boolean;
  id: number;
}

/**
 * Fix common OCR character misreads
 */
function normalizeOCRText(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .replace(/[oO]/g, "0") // Common OCR mistake: O -> 0
    .replace(/[lI|]/g, "1") // Common OCR mistake: l, I, | -> 1
    .replace(/[sS](?=\d)/g, "5") // S before digit -> 5
    .replace(/[Bb](?=\d)/g, "8") // B before digit -> 8
    .trim();
}

/**
 * Extract a single price value from text
 */
function extractSinglePrice(text: string): string | null {
  const patterns = [
    // Standard: $3.99, $12.49
    /\$\s*(\d{1,3})[\.,](\d{2,4})/,
    // Without dollar sign: 3.99, 12.49
    /(\d{1,3})[\.,](\d{2,4})/,
    // Spaced: $ 3 . 99, $3 99
    /\$?\s*(\d{1,3})\s*[\.,\s]\s*(\d{2,4})/,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) {
      const dollars = match[1];
      const cents = match[2];
      if (cents.length === 4) {
        return `${dollars}.${cents}`;
      }
      const value = parseFloat(`${dollars}.${cents}`);
      if (value > 0 && value < 1000) {
        return `${dollars}.${cents}`;
      }
    }
  }

  return null;
}

/**
 * Extract all price data from OCR text
 */
function extractAllPrices(rawText: string): ExtractedPriceData {
  const normalized = normalizeOCRText(rawText);

  const result: ExtractedPriceData = {
    displayPrice: null,
    unitPrice: null,
    unitBasis: null,
    promoText: null,
  };

  // Extract unit price and basis
  const unitPricePatterns = [
    /unit\s*price[:\s]*\$?\s*(\d+[\.,]\d{2,4})\s*(?:per\s*)?(ounce|oz|pound|lb|each|ea|ct|count|fl\s*oz)/i,
    /\$\s*(\d+[\.,]\d{2,4})\s*[\/\\]\s*(oz|lb|ea|ct|fl\s*oz)/i,
    /\$\s*(\d+[\.,]\d{2,4})\s*per\s*(ounce|oz|pound|lb|each|ea|ct|count|fl\s*oz)/i,
    /(\d+[\.,]\d{2,4})\s*per\s*(ounce|oz|pound|lb|each|ea)/i,
  ];

  for (const pattern of unitPricePatterns) {
    const match = normalized.match(pattern) || rawText.match(pattern);
    if (match) {
      result.unitPrice = match[1].replace(",", ".");
      const basis = match[2].toLowerCase();
      if (basis.includes("ounce") || basis === "oz" || basis === "fl oz") {
        result.unitBasis = "oz";
      } else if (basis.includes("pound") || basis === "lb") {
        result.unitBasis = "lb";
      } else if (basis.includes("each") || basis === "ea" || basis === "ct" || basis.includes("count")) {
        result.unitBasis = "ea";
      } else {
        result.unitBasis = basis;
      }
      break;
    }
  }

  // Extract promotional text
  const promoPatterns = [
    /(\d)\s*(?:for|\/)\s*\$?\s*(\d+(?:[\.,]\d{2})?)/i,
    /(buy\s*\d+\s*get\s*\d+\s*(?:free)?)/i,
    /(save\s*\$?\s*\d+(?:[\.,]\d{2})?)/i,
  ];

  for (const pattern of promoPatterns) {
    const match = rawText.match(pattern);
    if (match) {
      result.promoText = match[0];
      break;
    }
  }

  // Extract main display price
  const lines = rawText.split(/[\n\r]+/);

  for (const line of lines) {
    if (/unit\s*price/i.test(line) || /per\s*(oz|lb|ounce|pound)/i.test(line)) {
      continue;
    }

    const normalizedLine = normalizeOCRText(line);
    const price = extractSinglePrice(normalizedLine);

    if (price && price !== result.unitPrice) {
      result.displayPrice = price;
      break;
    }
  }

  // Fallback
  if (!result.displayPrice) {
    let searchText = normalized;
    if (result.unitPrice) {
      searchText = normalized.replace(new RegExp(result.unitPrice.replace(".", "\\."), "g"), "XXXX");
    }
    result.displayPrice = extractSinglePrice(searchText);
  }

  return result;
}

/**
 * Preprocess image for better OCR on stylized price tags
 */
function preprocessForOCR(imageData: ImageData): ImageData {
  const data = imageData.data;

  for (let i = 0; i < data.length; i += 4) {
    // Grayscale using luminance
    const gray = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];

    // Increase contrast
    const contrast = 1.5;
    const factor = (259 * (contrast * 100 + 255)) / (255 * (259 - contrast * 100));
    let enhanced = factor * (gray - 128) + 128;
    enhanced = Math.max(0, Math.min(255, enhanced));

    // Adaptive threshold
    const threshold = 140;
    const final = enhanced < threshold ? 0 : 255;

    data[i] = final;
    data[i + 1] = final;
    data[i + 2] = final;
  }

  return imageData;
}

/**
 * High-performance Tesseract OCR engine
 *
 * Key optimizations:
 * 1. Worker pool: Pre-initialized workers for parallel OCR
 * 2. Pipelined processing: Multiple frames processed simultaneously
 * 3. ROI tracking: Focus OCR on detected price regions
 * 4. Image preprocessing: Optimized for price tag recognition
 * 5. Native resolution: Use full camera resolution for better accuracy
 */
export class TesseractTurboPriceEngine implements ScannerEngine {
  private tesseract: TesseractModule | null = null;
  private resultHandlers = new Set<(result: ScanResult) => void>();
  private running = false;

  private stream: MediaStream | null = null;
  private pipeline: FramePipeline | null = null;
  private options: Required<HighPerformanceOptions> = DEFAULT_HP_OPTIONS;

  // Worker pool for parallel OCR
  private workers: TesseractWorker[] = [];
  private workerPool: TesseractWorker[] = [];
  private workersInitialized = false;

  // Canvas for preprocessing
  private preprocessCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;
  private preprocessCtx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null;

  // Speculative decode tracking
  private lastDecodedValue: string | null = null;
  private lastDecodeTime = 0;
  private consecutiveDecodes = 0;

  private async ensureTesseractLoaded(): Promise<TesseractModule> {
    if (!this.tesseract) {
      this.tesseract = await import("tesseract.js");
    }
    return this.tesseract;
  }

  /**
   * Initialize worker pool for parallel OCR
   */
  private async initWorkerPool(poolSize: number): Promise<void> {
    if (this.workersInitialized) return;

    const tesseract = await this.ensureTesseractLoaded();

    console.log(`[TesseractTurbo] Initializing ${poolSize} OCR workers...`);

    const workerPromises: Promise<TesseractWorker>[] = [];

    for (let i = 0; i < poolSize; i++) {
      workerPromises.push(
        (async () => {
          const worker = await tesseract.createWorker("eng", 1, {
            // Optimize for speed
            // logger: (m) => console.log(`[Worker ${i}]`, m),
          });

          // Configure worker for price recognition
          await worker.setParameters({
            tessedit_char_whitelist: "0123456789$.,¢ ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz/",
            tessedit_pageseg_mode: "6", // Uniform block of text
          } as Record<string, unknown>);

          return {
            worker,
            busy: false,
            id: i,
          };
        })()
      );
    }

    this.workers = await Promise.all(workerPromises);
    this.workerPool = [...this.workers];
    this.workersInitialized = true;

    console.log(`[TesseractTurbo] ${poolSize} OCR workers ready`);
  }

  async start(options: ScannerStartOptions): Promise<void> {
    const { kind, videoElement, highPerformance } = options;
    if (kind !== "price") return;
    if (this.running) return;
    this.running = true;

    // Merge options
    this.options = { ...DEFAULT_HP_OPTIONS, ...highPerformance };

    // Initialize worker pool
    await this.initWorkerPool(this.options.pipelineDepth);

    // Initialize preprocessing canvas
    if (typeof OffscreenCanvas !== "undefined") {
      this.preprocessCanvas = new OffscreenCanvas(1, 1);
      this.preprocessCtx = this.preprocessCanvas.getContext("2d", {
        willReadFrequently: true,
      }) as OffscreenCanvasRenderingContext2D;
    } else {
      this.preprocessCanvas = document.createElement("canvas");
      this.preprocessCtx = this.preprocessCanvas.getContext("2d", {
        willReadFrequently: true,
      });
    }

    // Request high-resolution camera stream
    const constraints = getHighPerformanceConstraints(this.options.preferNativeResolution);

    try {
      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      videoElement.srcObject = this.stream;
      await videoElement.play();

      const track = this.stream.getVideoTracks()[0];
      const settings = track.getSettings();
      console.log(`[TesseractTurbo] Camera: ${settings.width}x${settings.height} @ ${settings.frameRate}fps`);
    } catch (err) {
      console.warn("[TesseractTurbo] High-res camera failed, falling back:", err);
      const fallbackConstraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      };
      this.stream = await navigator.mediaDevices.getUserMedia(fallbackConstraints);
      videoElement.srcObject = this.stream;
      await videoElement.play();
    }

    // Target FPS - OCR is slower than barcode, so we process fewer frames
    // but still aim for 4 successful reads/second
    const targetFps = Math.min(30, this.options.targetScansPerSecond * 4);

    // Create and start frame pipeline
    this.pipeline = new FramePipeline({
      targetFps,
      maxPipelineDepth: this.options.pipelineDepth,
      enableROI: this.options.enableROITracking,
      roiPadding: 1.2, // Less padding for OCR (need tighter focus)
      roiTimeoutFrames: 8,
      enableFusion: this.options.enableMultiFrameFusion,
      fusionFrames: this.options.fusionFrameCount,
      preferImageBitmap: false, // We need ImageData for preprocessing
      processScale: 1.0, // Use full resolution
    });

    this.pipeline.start(videoElement, this.processFrame.bind(this));
  }

  /**
   * Process a single frame from the pipeline
   */
  private async processFrame(frame: CapturedFrame): Promise<void> {
    if (!this.running) return;

    // Get a worker from the pool
    const workerWrapper = this.workerPool.find((w) => !w.busy);
    if (!workerWrapper) {
      // All workers busy, skip this frame
      return;
    }

    workerWrapper.busy = true;
    const startTime = Date.now();

    try {
      // Preprocess the frame for better OCR
      const processedImage = await this.preprocessFrame(frame);
      if (!processedImage) {
        return;
      }

      // Run OCR
      const result = await workerWrapper.worker.recognize(processedImage);
      const text = result.data.text ?? "";

      if (text.trim()) {
        const priceData = extractAllPrices(text);

        if (priceData.displayPrice) {
          const latencyMs = Date.now() - startTime;

          // Simple ROI estimation based on text location
          const boundingBox = this.estimatePriceBoundingBox(result.data, frame);
          this.pipeline?.updateROI(boundingBox ?? null, priceData.displayPrice);
          this.pipeline?.recordDecode(latencyMs);

          // Track consecutive decodes for confidence
          const now = Date.now();
          if (priceData.displayPrice === this.lastDecodedValue && now - this.lastDecodeTime < 500) {
            this.consecutiveDecodes++;
          } else {
            this.consecutiveDecodes = 1;
          }
          this.lastDecodedValue = priceData.displayPrice;
          this.lastDecodeTime = now;

          // Emit result
          const scanResult: ScanResult = {
            kind: "price",
            value: priceData.displayPrice,
            raw: result,
            confidence: Math.min(100, result.data.confidence + this.consecutiveDecodes * 10),
            timestamp: now,
            priceData,
            boundingBox,
            latencyMs,
          };

          this.resultHandlers.forEach((h) => h(scanResult));
        } else {
          this.pipeline?.updateROI(null, null);
        }
      } else {
        this.pipeline?.updateROI(null, null);
      }
    } catch (err) {
      console.error("[TesseractTurbo] OCR error:", err);
      this.pipeline?.updateROI(null, null);
    } finally {
      workerWrapper.busy = false;
    }
  }

  /**
   * Preprocess frame for OCR
   */
  private async preprocessFrame(frame: CapturedFrame): Promise<HTMLCanvasElement | OffscreenCanvas | null> {
    if (!this.preprocessCanvas || !this.preprocessCtx) return null;

    // Resize if needed
    if (this.preprocessCanvas.width !== frame.width || this.preprocessCanvas.height !== frame.height) {
      this.preprocessCanvas.width = frame.width;
      this.preprocessCanvas.height = frame.height;
    }

    // Draw frame
    if (frame.image instanceof ImageBitmap) {
      this.preprocessCtx.drawImage(frame.image, 0, 0);
    } else {
      this.preprocessCtx.putImageData(frame.image, 0, 0);
    }

    // Get and preprocess image data
    const imageData = this.preprocessCtx.getImageData(0, 0, frame.width, frame.height);
    const processed = preprocessForOCR(imageData);
    this.preprocessCtx.putImageData(processed, 0, 0);

    return this.preprocessCanvas;
  }

  /**
   * Estimate bounding box from Tesseract result
   */
  private estimatePriceBoundingBox(
    data: Tesseract.Page,
    frame: CapturedFrame
  ): BoundingBox | undefined {
    try {
      // Find the word that looks like a price
      const priceWords = data.words?.filter((w) => /\$?\d+[\.,]\d{2}/.test(w.text)) ?? [];

      if (priceWords.length === 0) return undefined;

      // Use the first price-like word's bounding box
      const word = priceWords[0];
      const bbox = word.bbox;

      return {
        x: bbox.x0 / frame.width,
        y: bbox.y0 / frame.height,
        width: (bbox.x1 - bbox.x0) / frame.width,
        height: (bbox.y1 - bbox.y0) / frame.height,
      };
    } catch {
      return undefined;
    }
  }

  stop(): void {
    this.running = false;

    this.pipeline?.stop();
    this.pipeline = null;

    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }

    // Don't terminate workers - keep them warm for next scan session
    // This avoids cold-start delay on subsequent scans

    // Reset tracking
    this.lastDecodedValue = null;
    this.lastDecodeTime = 0;
    this.consecutiveDecodes = 0;
  }

  /**
   * Fully terminate workers (call on app unmount)
   */
  async terminate(): Promise<void> {
    this.stop();

    for (const w of this.workers) {
      await w.worker.terminate();
    }
    this.workers = [];
    this.workerPool = [];
    this.workersInitialized = false;
  }

  onResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.add(handler);
  }

  offResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.delete(handler);
  }

  getMetrics(): ScannerMetrics {
    return this.pipeline?.getMetrics() ?? {
      fps: 0,
      decodesPerSecond: 0,
      avgDecodeLatencyMs: 0,
      pipelineDepth: 0,
      resolution: { width: 0, height: 0 },
    };
  }
}

// Type augmentation for Tesseract
// eslint-disable-next-line @typescript-eslint/no-namespace
declare namespace Tesseract {
  interface WorkerParams {
    tessedit_char_whitelist?: string;
    tessedit_pageseg_mode?: string;
  }

  interface Page {
    text: string;
    confidence: number;
    words?: Array<{
      text: string;
      confidence: number;
      bbox: { x0: number; y0: number; x1: number; y1: number };
    }>;
  }
}
