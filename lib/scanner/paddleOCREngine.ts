// lib/scanner/paddleOCREngine.ts
//
// PaddleOCR-based price scanning engine using ONNX Runtime or API
// - ONNX mode (Chrome/Firefox): Fast continuous scanning ~5/sec
// - API mode (Safari/iOS): Manual capture button - user taps to scan
// This eliminates rate limits and creates better training data

import type { ScannerEngine, ScanResult, ScannerStartOptions, ScannerMetrics } from "./types";
import { paddleOCR } from "../ml/paddleOCRInference";

type ResultCallback = (result: ScanResult) => void;

/**
 * Save low-confidence scans to ML training pipeline
 * Captures scans below 90% confidence and all failed scans for analysis
 */
async function saveToMLPipeline(
  imageBase64: string,
  detectedPrice: string | null,
  confidence: number,
  wasSuccessful: boolean,
  latencyMs: number
): Promise<void> {
  try {
    const response = await fetch("/api/ml/save-scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        imageBase64,
        detectedPrice: wasSuccessful ? parseFloat(detectedPrice || "0") : null,
        detectedConfidence: confidence,
        userCorrected: false, // Not yet corrected by user
        modelVersion: "v1.0",
        timestamp: Date.now(),
        reason: confidence < 0.9 ? "low_confidence" : "failed_scan",
      }),
    });

    if (!response.ok) {
      console.warn("[ML Pipeline] Failed to save scan:", response.status);
    }
  } catch (err) {
    console.error("[ML Pipeline] Error saving scan:", err);
  }
}

/**
 * Detect if we're on Safari/iOS (uses capture button mode)
 */
function isSafariOrIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const isSafari = /^((?!chrome|android).)*safari/i.test(ua);
  const isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return isSafari || isIOS;
}

/**
 * PaddleOCR-based price scanner engine
 * - ONNX mode: Continuous scanning loop (Chrome/Firefox)
 * - API mode: Manual capture via captureNow() method (Safari/iOS)
 */
export class PaddleOCREngine implements ScannerEngine {
  private videoElement: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private running = false;
  private animFrameId: number | null = null;
  private resultCallback: ResultCallback | null = null;
  private lastScanTime = 0;
  private scanCount = 0;
  private totalLatency = 0;
  private pendingScan = false; // Prevent overlapping scans
  private lastCapturedImageData: ImageData | null = null; // Store for training data

  // Mode detection
  readonly useApiMode = isSafariOrIOS();
  readonly useCaptureButton = isSafariOrIOS(); // API mode uses capture button
  private readonly MIN_SCAN_INTERVAL = 200; // Only applies to ONNX continuous mode
  private modelLoadFailed = false;

  async start(options: ScannerStartOptions): Promise<void> {
    this.videoElement = options.videoElement;
    
    console.log(`[PaddleOCREngine] Starting in ${this.useApiMode ? 'API (capture button)' : 'ONNX (continuous)'} mode`);
    
    // Create offscreen canvas for frame capture
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
    
    if (!this.ctx) {
      throw new Error("Failed to create canvas context");
    }

    // Pre-load the ONNX model (only for ONNX mode)
    if (!this.useApiMode) {
      console.log("[PaddleOCREngine] Pre-loading ONNX model...");
      
      try {
        const available = await paddleOCR.isAvailable();
        
        if (available) {
          await paddleOCR.loadModels();
          console.log("[PaddleOCREngine] Model loaded, starting scan loop");
        } else {
          console.warn("[PaddleOCREngine] PaddleOCR model not available");
          this.modelLoadFailed = true;
        }
      } catch (err) {
        console.error("[PaddleOCREngine] Failed to load model:", err);
        this.modelLoadFailed = true;
      }
    } else {
      console.log("[PaddleOCREngine] API mode - no local model, waiting for capture button");
    }

    this.running = true;
    this.lastScanTime = 0;
    this.scanCount = 0;
    this.totalLatency = 0;

    // Only start continuous scan loop for ONNX mode
    // API mode uses captureNow() triggered by user
    if (!this.useCaptureButton) {
      this.scanLoop();
    }
  }

  stop(): void {
    this.running = false;
    
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }
    
    if (this.scanCount > 0) {
      const avgLatency = this.totalLatency / this.scanCount;
      console.log(`[PaddleOCREngine] Stopped. ${this.scanCount} scans, avg ${avgLatency.toFixed(0)}ms`);
    }
    
    this.videoElement = null;
    this.canvas = null;
    this.ctx = null;
  }

  onResult(callback: ResultCallback): void {
    this.resultCallback = callback;
  }

  offResult(): void {
    this.resultCallback = null;
  }

  private scanLoop = (): void => {
    if (!this.running) return;
    // Capture button mode doesn't use the scan loop
    if (this.useCaptureButton) return;

    const now = performance.now();
    
    // Throttle scan rate and prevent overlapping scans
    if (now - this.lastScanTime >= this.MIN_SCAN_INTERVAL && !this.pendingScan) {
      this.lastScanTime = now;
      this.performScan().catch(console.error);
    }

    this.animFrameId = requestAnimationFrame(this.scanLoop);
  };

  /**
   * Manual capture - triggered by user tapping capture button
   * Used in API/Safari mode to eliminate rate limits
   * Returns true if capture started, false if busy
   */
  async captureNow(): Promise<boolean> {
    if (!this.running) return false;
    if (this.pendingScan) {
      console.log("[PaddleOCREngine] Capture already in progress");
      return false;
    }
    
    console.log("[PaddleOCREngine] Manual capture triggered");
    await this.performScan();
    return true;
  }

  /**
   * Get the last captured image data (for training data collection)
   */
  getLastCapturedImage(): ImageData | null {
    return this.lastCapturedImageData;
  }

  private async performScan(): Promise<void> {
    if (!this.videoElement || !this.canvas || !this.ctx) return;
    if (this.videoElement.readyState < 2) return; // Not ready
    if (this.modelLoadFailed && !this.useApiMode) return; // ONNX model failed, skip
    if (this.pendingScan) return; // Already scanning

    const video = this.videoElement;
    const { videoWidth, videoHeight } = video;
    
    if (videoWidth === 0 || videoHeight === 0) return;
    
    // Mark as pending to prevent overlapping scans
    this.pendingScan = true;

    // Capture center region (likely where price tag is)
    const captureWidth = Math.min(640, videoWidth);
    const captureHeight = Math.min(480, videoHeight);
    const offsetX = (videoWidth - captureWidth) / 2;
    const offsetY = (videoHeight - captureHeight) / 2;

    this.canvas.width = captureWidth;
    this.canvas.height = captureHeight;

    // Draw video frame to canvas
    this.ctx.drawImage(
      video,
      offsetX, offsetY, captureWidth, captureHeight,
      0, 0, captureWidth, captureHeight
    );

    const imageData = this.ctx.getImageData(0, 0, captureWidth, captureHeight);
    
    // Store for training data collection
    this.lastCapturedImageData = imageData;

    // Run OCR
    const startTime = performance.now();
    
    try {
      const result = await paddleOCR.recognize(imageData);
      const latency = performance.now() - startTime;

      this.scanCount++;
      this.totalLatency += latency;

      // Convert ImageData to base64 for ML pipeline
      const canvas = document.createElement("canvas");
      canvas.width = imageData.width;
      canvas.height = imageData.height;
      const ctx = canvas.getContext("2d")!;
      ctx.putImageData(imageData, 0, 0);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
      const imageBase64 = dataUrl.split(",")[1];

      if (result.text && this.resultCallback) {
        // Extract price from OCR text
        const priceMatch = result.text.match(/\$?\s*(\d+[\.,]\d{2})/);
        
        if (priceMatch) {
          const priceCents = Math.round(parseFloat(priceMatch[1].replace(",", ".")) * 100);
          const priceStr = (priceCents / 100).toFixed(2);
          
          const scanResult: ScanResult = {
            kind: "price",
            value: priceStr,
            raw: result.text,
            confidence: result.confidence,
            timestamp: Date.now(),
            latencyMs: latency,
            priceData: {
              displayPrice: priceStr,
              unitPrice: null,
              unitBasis: null,
              promoText: null,
            },
          };

          console.log(`[PaddleOCREngine] Detected: $${priceStr} (confidence: ${result.confidence.toFixed(2)}, ${latency.toFixed(0)}ms)`);
          
          // Save low-confidence successful scans to ML pipeline
          if (result.confidence < 0.9) {
            console.log(`[PaddleOCREngine] Low confidence (${(result.confidence * 100).toFixed(0)}%) - saving for ML training`);
            saveToMLPipeline(imageBase64, priceStr, result.confidence, true, latency);
          }
          
          this.resultCallback(scanResult);
        } else {
          // Failed to extract price - save for ML pipeline analysis
          console.log("[PaddleOCREngine] No price detected in OCR text - saving for ML training");
          saveToMLPipeline(imageBase64, null, result.confidence, false, latency);
        }
      } else {
        // No OCR text at all - save as failed scan
        if (result.text === "") {
          console.log("[PaddleOCREngine] OCR returned no text - saving for ML training");
          saveToMLPipeline(imageBase64, null, 0, false, latency);
        }
      }
    } catch (err) {
      console.error("[PaddleOCREngine] Scan error:", err);
      // Don't crash the scan loop on errors
    } finally {
      // Always clear pending flag
      this.pendingScan = false;
    }
  }

  /**
   * Get performance metrics
   */
  getMetrics(): ScannerMetrics {
    const avgLatency = this.scanCount > 0 ? this.totalLatency / this.scanCount : 0;
    const decodesPerSecond = avgLatency > 0 ? 1000 / avgLatency : 0;
    
    return {
      fps: decodesPerSecond * 2, // Approximate frame rate
      decodesPerSecond,
      avgDecodeLatencyMs: avgLatency,
      pipelineDepth: 1,
      resolution: {
        width: this.canvas?.width || 0,
        height: this.canvas?.height || 0,
      },
    };
  }
}
