// lib/scanner/zxingTurboEngine.ts
//
// High-performance barcode scanning engine using ZXing with:
// - Pipelined frame processing (multiple decodes in-flight)
// - ROI tracking to focus on detected barcode zones
// - Native resolution camera capture
// - Target: 4+ successful decodes per second (240+/min)
//
// Inspired by Scandit's approach:
// - Continuous autofocus + exposure keeps frames usable
// - Region-of-interest tracking follows likely barcode zones
// - Speculative decoding tries reads before full stabilization
// - Async validation while next frame is already processing

import type { 
  BoundingBox,
  HighPerformanceOptions, 
  ScannerEngine, 
  ScannerMetrics, 
  ScannerStartOptions, 
  ScanResult 
} from "./types";
import { 
  CapturedFrame, 
  FramePipeline, 
  getHighPerformanceConstraints 
} from "./framePipeline";

type ZXingBrowserModule = typeof import("@zxing/browser");
type ZXingLibraryModule = typeof import("@zxing/library");

/**
 * Default high-performance options for barcode scanning
 */
const DEFAULT_HP_OPTIONS: Required<HighPerformanceOptions> = {
  targetScansPerSecond: 4,
  enableROITracking: true,
  enableMultiFrameFusion: false, // Not needed for barcodes typically
  fusionFrameCount: 3,
  enableSpeculativeDecoding: true,
  pipelineDepth: 3,
  preferNativeResolution: true,
};

/**
 * High-performance ZXing barcode scanner
 * 
 * Key optimizations:
 * 1. Pipelined decode: Multiple frames processed simultaneously
 * 2. ROI tracking: Once barcode found, focus decode on that region
 * 3. Native resolution: Use full camera resolution for better reads
 * 4. Speculative decode: Start decode before full stabilization
 * 5. Format hints: Only scan expected barcode formats
 */
export class ZXingTurboBarcodeEngine implements ScannerEngine {
  private zxingBrowser: ZXingBrowserModule | null = null;
  private zxingLib: ZXingLibraryModule | null = null;
  private resultHandlers = new Set<(result: ScanResult) => void>();
  private running = false;

  private stream: MediaStream | null = null;
  private pipeline: FramePipeline | null = null;
  private options: Required<HighPerformanceOptions> = DEFAULT_HP_OPTIONS;

  // Decode workers - we create multiple readers for parallel decode
  private readers: InstanceType<ZXingBrowserModule["BrowserMultiFormatReader"]>[] = [];
  private readerPool: InstanceType<ZXingBrowserModule["BrowserMultiFormatReader"]>[] = [];

  // Speculative decode tracking
  private lastDecodedValue: string | null = null;
  private lastDecodeTime = 0;
  private consecutiveDecodes = 0;

  // Canvas pool for parallel decode
  private canvasPool: (OffscreenCanvas | HTMLCanvasElement)[] = [];

  private async ensureZXingLoaded(): Promise<{
    browser: ZXingBrowserModule;
    library: ZXingLibraryModule;
  }> {
    if (!this.zxingBrowser) {
      this.zxingBrowser = await import("@zxing/browser");
    }
    if (!this.zxingLib) {
      this.zxingLib = await import("@zxing/library");
    }
    return { browser: this.zxingBrowser, library: this.zxingLib };
  }

  async start(options: ScannerStartOptions): Promise<void> {
    const { kind, videoElement, highPerformance } = options;
    if (kind !== "barcode") return;
    if (this.running) return;
    this.running = true;

    // Merge options
    this.options = { ...DEFAULT_HP_OPTIONS, ...highPerformance };

    const { browser: zxing, library: lib } = await this.ensureZXingLoaded();

    // Configure format hints for faster decode
    const hints = new Map();
    hints.set(lib.DecodeHintType.POSSIBLE_FORMATS, [
      // Product barcodes
      lib.BarcodeFormat.UPC_A,
      lib.BarcodeFormat.UPC_E,
      lib.BarcodeFormat.EAN_13,
      lib.BarcodeFormat.EAN_8,
      lib.BarcodeFormat.CODE_128,
      // Electronic shelf labels print a QR/DataMatrix that decodes reliably
      // at sizes/angles where the printed text is unreadable.
      lib.BarcodeFormat.QR_CODE,
      lib.BarcodeFormat.DATA_MATRIX,
    ]);
    // TRY_HARDER = false for speed; ROI tracking compensates for accuracy
    hints.set(lib.DecodeHintType.TRY_HARDER, false);

    // Create reader pool for parallel decodes
    const poolSize = this.options.pipelineDepth;
    this.readers = [];
    this.readerPool = [];
    
    for (let i = 0; i < poolSize; i++) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const reader = new zxing.BrowserMultiFormatReader(hints as any, {
        delayBetweenScanAttempts: 0,
        delayBetweenScanSuccess: 0,
      });
      this.readers.push(reader);
      this.readerPool.push(reader);
    }

    // Create canvas pool for parallel processing
    this.canvasPool = [];
    for (let i = 0; i < poolSize; i++) {
      if (typeof OffscreenCanvas !== "undefined") {
        this.canvasPool.push(new OffscreenCanvas(1, 1));
      } else {
        this.canvasPool.push(document.createElement("canvas"));
      }
    }

    // Request high-resolution camera stream
    const constraints = getHighPerformanceConstraints(this.options.preferNativeResolution);
    
    try {
      this.stream = await navigator.mediaDevices.getUserMedia(constraints);
      videoElement.srcObject = this.stream;
      await videoElement.play();

      // Log actual resolution achieved
      const track = this.stream.getVideoTracks()[0];
      const settings = track.getSettings();
      console.log(`[ZXingTurbo] Camera: ${settings.width}x${settings.height} @ ${settings.frameRate}fps`);
    } catch (err) {
      // Fallback to standard resolution
      console.warn("[ZXingTurbo] High-res camera failed, falling back:", err);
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

    // Calculate target FPS based on scans per second
    // We want to process more frames than our target to account for decode failures
    const targetFps = Math.min(60, this.options.targetScansPerSecond * 8);

    // Create and start frame pipeline
    this.pipeline = new FramePipeline({
      targetFps,
      maxPipelineDepth: this.options.pipelineDepth,
      enableROI: this.options.enableROITracking,
      roiPadding: 1.5, // 50% padding around detected barcode
      roiTimeoutFrames: 10,
      enableFusion: this.options.enableMultiFrameFusion,
      fusionFrames: this.options.fusionFrameCount,
      preferImageBitmap: true,
      processScale: 1.0, // Use full resolution
    });

    this.pipeline.start(videoElement, this.processFrame.bind(this));
  }

  /**
   * Process a single frame from the pipeline
   */
  private async processFrame(frame: CapturedFrame): Promise<void> {
    if (!this.running) return;

    // Get a reader from the pool
    const reader = this.readerPool.pop();
    if (!reader) {
      // All readers busy, skip this frame
      return;
    }

    // Get a canvas from pool
    const canvasIndex = this.readers.indexOf(reader);
    const canvas = this.canvasPool[canvasIndex];
    if (!canvas) {
      this.readerPool.push(reader);
      return;
    }

    const startTime = Date.now();

    try {
      // Resize canvas to frame size
      if (canvas.width !== frame.width || canvas.height !== frame.height) {
        canvas.width = frame.width;
        canvas.height = frame.height;
      }

      const ctx = canvas.getContext("2d") as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
      if (!ctx) {
        return;
      }

      // Draw frame to canvas
      if (frame.image instanceof ImageBitmap) {
        ctx.drawImage(frame.image, 0, 0);
      } else {
        ctx.putImageData(frame.image, 0, 0);
      }

      // Decode barcode
      const result = await this.decodeFromCanvas(reader, canvas);

      if (result) {
        const latencyMs = Date.now() - startTime;
        
        // Track for ROI
        const boundingBox = this.extractBoundingBox(result, frame);
        this.pipeline?.updateROI(boundingBox ?? null, result.value);
        this.pipeline?.recordDecode(latencyMs);

        // Speculative decode validation
        const now = Date.now();
        if (result.value === this.lastDecodedValue && now - this.lastDecodeTime < 500) {
          this.consecutiveDecodes++;
        } else {
          this.consecutiveDecodes = 1;
        }
        this.lastDecodedValue = result.value;
        this.lastDecodeTime = now;

        // Emit result
        const scanResult: ScanResult = {
          kind: "barcode",
          value: result.value,
          raw: result.raw,
          confidence: this.consecutiveDecodes > 1 ? 1.0 : 0.8,
          timestamp: now,
          boundingBox,
          latencyMs,
        };

        this.resultHandlers.forEach((h) => h(scanResult));
      }
    } catch {
      // Decode failed - this is normal, many frames won't have barcodes
      // Update ROI tracker that we didn't find anything
      this.pipeline?.updateROI(null, null);
    } finally {
      // Return reader to pool
      this.readerPool.push(reader);
    }
  }

  /**
   * Decode barcode from canvas using ZXing
   */
  private async decodeFromCanvas(
    reader: InstanceType<ZXingBrowserModule["BrowserMultiFormatReader"]>,
    canvas: OffscreenCanvas | HTMLCanvasElement
  ): Promise<{ value: string; raw: unknown } | null> {
    try {
      // ZXing's decodeFromCanvas method
      const readerAny = reader as unknown as {
        decodeFromCanvas?: (canvas: HTMLCanvasElement | OffscreenCanvas) => Promise<unknown>;
        decodeFromImageElement?: (img: HTMLImageElement) => Promise<unknown>;
      };

      let result: unknown;

      if (typeof readerAny.decodeFromCanvas === "function") {
        result = await readerAny.decodeFromCanvas(canvas);
      } else {
        // Fallback: convert to blob and create image
        const blob = await (canvas as OffscreenCanvas).convertToBlob?.() 
          || await new Promise<Blob>((resolve) => {
              (canvas as HTMLCanvasElement).toBlob((b) => resolve(b!));
            });
        
        const url = URL.createObjectURL(blob);
        const img = new Image();
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = url;
        });
        
        try {
          // Use the library's decode method directly
          if (this.zxingLib) {
            const luminanceSource = new this.zxingLib.HTMLCanvasElementLuminanceSource(canvas as HTMLCanvasElement);
            const binaryBitmap = new this.zxingLib.BinaryBitmap(
              new this.zxingLib.HybridBinarizer(luminanceSource)
            );
            const multiReader = new this.zxingLib.MultiFormatReader();
            result = multiReader.decode(binaryBitmap);
          }
        } finally {
          URL.revokeObjectURL(url);
        }
      }

      if (!result) return null;

      const r = result as { getText?: () => string };
      const text = typeof r.getText === "function" ? r.getText() : "";
      if (!text) return null;

      return { value: text, raw: result };
    } catch {
      return null;
    }
  }

  /**
   * Extract bounding box from ZXing result
   */
  private extractBoundingBox(
    result: { value: string; raw: unknown },
    frame: CapturedFrame
  ): BoundingBox | undefined {
    try {
      const raw = result.raw as { getResultPoints?: () => Array<{ getX: () => number; getY: () => number }> };
      if (typeof raw.getResultPoints !== "function") return undefined;

      const pts = raw.getResultPoints();
      if (!pts || pts.length === 0) return undefined;

      const xs = pts.map((p) => (typeof p.getX === "function" ? p.getX() : 0));
      const ys = pts.map((p) => (typeof p.getY === "function" ? p.getY() : 0));

      const minX = Math.min(...xs);
      const maxX = Math.max(...xs);
      const minY = Math.min(...ys);
      const maxY = Math.max(...ys);

      // Normalize to 0-1
      return {
        x: minX / frame.width,
        y: minY / frame.height,
        width: (maxX - minX) / frame.width,
        height: (maxY - minY) / frame.height,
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

    // Clear reader pool
    this.readers = [];
    this.readerPool = [];
    this.canvasPool = [];

    // Reset tracking
    this.lastDecodedValue = null;
    this.lastDecodeTime = 0;
    this.consecutiveDecodes = 0;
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
