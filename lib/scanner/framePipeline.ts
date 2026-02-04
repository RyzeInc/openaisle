// lib/scanner/framePipeline.ts
//
// High-performance frame capture and processing pipeline.
// Implements Scandit-style continuous capture with overlapping decode.
//
// Key techniques:
// 1. requestVideoFrameCallback for frame-accurate capture (when available)
// 2. Pipelined async decode (N frames in-flight simultaneously)
// 3. ROI tracking to focus on likely content zones
// 4. Multi-frame fusion for motion blur compensation
// 5. Native resolution capture for maximum decode accuracy

import type { BoundingBox, ROITracker, ScannerMetrics } from "./types";

/**
 * Frame data captured from video
 */
export interface CapturedFrame {
  /** ImageBitmap for efficient GPU transfer (preferred) or ImageData fallback */
  image: ImageBitmap | ImageData;
  /** Timestamp when frame was captured */
  timestamp: number;
  /** Video dimensions at capture time */
  width: number;
  height: number;
  /** Frame sequence number */
  frameNumber: number;
  /** Region of interest (if ROI tracking enabled) */
  roi?: BoundingBox;
}

/**
 * Pipeline configuration
 */
export interface PipelineConfig {
  /** Target frames per second to process (default: 30) */
  targetFps: number;
  /** Maximum frames in-flight in decode pipeline (default: 3) */
  maxPipelineDepth: number;
  /** Enable ROI tracking */
  enableROI: boolean;
  /** ROI padding factor (1.0 = exact box, 1.5 = 50% padding) */
  roiPadding: number;
  /** Frames before ROI resets to full-frame scan */
  roiTimeoutFrames: number;
  /** Enable multi-frame fusion */
  enableFusion: boolean;
  /** Number of frames to accumulate for fusion */
  fusionFrames: number;
  /** Use ImageBitmap when available (faster GPU transfer) */
  preferImageBitmap: boolean;
  /** Downscale factor for processing (1.0 = native, 0.5 = half) */
  processScale: number;
}

const DEFAULT_CONFIG: PipelineConfig = {
  targetFps: 30,
  maxPipelineDepth: 3,
  enableROI: true,
  roiPadding: 1.3,
  roiTimeoutFrames: 15,
  enableFusion: false,
  fusionFrames: 3,
  preferImageBitmap: true,
  processScale: 1.0,
};

/**
 * Metrics collector for performance monitoring
 */
class MetricsCollector {
  private frameTimestamps: number[] = [];
  private decodeTimestamps: number[] = [];
  private decodeLatencies: number[] = [];
  private currentPipelineDepth = 0;
  private resolution = { width: 0, height: 0 };

  private readonly windowMs = 1000; // 1 second rolling window

  recordFrame(): void {
    this.frameTimestamps.push(Date.now());
    this.pruneOld(this.frameTimestamps);
  }

  recordDecode(latencyMs: number): void {
    const now = Date.now();
    this.decodeTimestamps.push(now);
    this.decodeLatencies.push(latencyMs);
    this.pruneOld(this.decodeTimestamps);
    // Keep latencies in sync
    while (this.decodeLatencies.length > this.decodeTimestamps.length) {
      this.decodeLatencies.shift();
    }
  }

  setPipelineDepth(depth: number): void {
    this.currentPipelineDepth = depth;
  }

  setResolution(width: number, height: number): void {
    this.resolution = { width, height };
  }

  getMetrics(): ScannerMetrics {
    this.pruneOld(this.frameTimestamps);
    this.pruneOld(this.decodeTimestamps);

    const fps = this.frameTimestamps.length;
    const decodesPerSecond = this.decodeTimestamps.length;
    const avgLatency =
      this.decodeLatencies.length > 0
        ? this.decodeLatencies.reduce((a, b) => a + b, 0) / this.decodeLatencies.length
        : 0;

    return {
      fps,
      decodesPerSecond,
      avgDecodeLatencyMs: Math.round(avgLatency),
      pipelineDepth: this.currentPipelineDepth,
      resolution: this.resolution,
    };
  }

  private pruneOld(arr: number[]): void {
    const cutoff = Date.now() - this.windowMs;
    while (arr.length > 0 && arr[0] < cutoff) {
      arr.shift();
    }
  }

  reset(): void {
    this.frameTimestamps = [];
    this.decodeTimestamps = [];
    this.decodeLatencies = [];
    this.currentPipelineDepth = 0;
  }
}

/**
 * ROI (Region of Interest) Tracker
 * Follows detected content across frames to narrow decode area
 */
class ROITrackerImpl implements ROITracker {
  box: BoundingBox | null = null;
  confidence = 0;
  framesSinceDetection = 0;
  trackedValue: string | null = null;

  private readonly timeoutFrames: number;
  private readonly padding: number;

  constructor(timeoutFrames: number, padding: number) {
    this.timeoutFrames = timeoutFrames;
    this.padding = padding;
  }

  update(detected: BoundingBox | null, value: string | null): void {
    if (detected) {
      // Apply padding to ROI
      const padX = detected.width * (this.padding - 1) / 2;
      const padY = detected.height * (this.padding - 1) / 2;

      this.box = {
        x: Math.max(0, detected.x - padX),
        y: Math.max(0, detected.y - padY),
        width: Math.min(1 - detected.x + padX, detected.width * this.padding),
        height: Math.min(1 - detected.y + padY, detected.height * this.padding),
      };
      this.confidence = 1.0;
      this.framesSinceDetection = 0;
      this.trackedValue = value;
    } else {
      this.framesSinceDetection++;
      // Decay confidence
      this.confidence = Math.max(0, this.confidence - 0.1);

      // Reset after timeout
      if (this.framesSinceDetection > this.timeoutFrames) {
        this.box = null;
        this.trackedValue = null;
      }
    }
  }

  getROI(): BoundingBox | null {
    return this.confidence > 0.3 ? this.box : null;
  }

  reset(): void {
    this.box = null;
    this.confidence = 0;
    this.framesSinceDetection = 0;
    this.trackedValue = null;
  }
}

/**
 * Frame fusion buffer for multi-frame averaging
 * Helps with motion blur and low-light conditions
 */
class FrameFusionBuffer {
  private frames: ImageData[] = [];
  private readonly maxFrames: number;
  private readonly canvas: OffscreenCanvas | HTMLCanvasElement;
  private readonly ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

  constructor(maxFrames: number) {
    this.maxFrames = maxFrames;
    // Use OffscreenCanvas if available for better performance
    if (typeof OffscreenCanvas !== "undefined") {
      this.canvas = new OffscreenCanvas(1, 1);
      this.ctx = this.canvas.getContext("2d")!;
    } else {
      this.canvas = document.createElement("canvas");
      this.ctx = this.canvas.getContext("2d")!;
    }
  }

  addFrame(imageData: ImageData): void {
    this.frames.push(imageData);
    if (this.frames.length > this.maxFrames) {
      this.frames.shift();
    }
  }

  /**
   * Get fused frame by averaging pixel values
   * This helps reduce noise and motion blur
   */
  getFusedFrame(): ImageData | null {
    if (this.frames.length < 2) return this.frames[0] ?? null;

    const width = this.frames[0].width;
    const height = this.frames[0].height;

    // Resize canvas if needed
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    // Average all frames
    const result = new ImageData(width, height);
    const data = result.data;
    const frameCount = this.frames.length;

    for (let i = 0; i < data.length; i += 4) {
      let r = 0, g = 0, b = 0;
      for (const frame of this.frames) {
        r += frame.data[i];
        g += frame.data[i + 1];
        b += frame.data[i + 2];
      }
      data[i] = Math.round(r / frameCount);
      data[i + 1] = Math.round(g / frameCount);
      data[i + 2] = Math.round(b / frameCount);
      data[i + 3] = 255; // Full alpha
    }

    return result;
  }

  clear(): void {
    this.frames = [];
  }
}

/**
 * High-performance frame capture pipeline
 * 
 * Features:
 * - Uses requestVideoFrameCallback when available for frame-accurate timing
 * - Falls back to requestAnimationFrame with timing compensation
 * - Supports pipelined decode (multiple frames in-flight)
 * - ROI tracking to focus processing on likely content areas
 * - Multi-frame fusion for motion blur compensation
 */
export class FramePipeline {
  private config: PipelineConfig;
  private videoElement: HTMLVideoElement | null = null;
  private running = false;
  private frameNumber = 0;

  private readonly metrics = new MetricsCollector();
  private roiTracker: ROITrackerImpl;
  private fusionBuffer: FrameFusionBuffer | null = null;

  // Pipeline state
  private inFlightFrames = 0;
  private lastFrameTime = 0;
  private frameCallbackId: number | null = null;
  private animationFrameId: number | null = null;

  // Canvas for frame extraction
  private captureCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;
  private captureCtx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null = null;

  // Frame handler
  private frameHandler: ((frame: CapturedFrame) => Promise<void>) | null = null;

  constructor(config: Partial<PipelineConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.roiTracker = new ROITrackerImpl(
      this.config.roiTimeoutFrames,
      this.config.roiPadding
    );
    if (this.config.enableFusion) {
      this.fusionBuffer = new FrameFusionBuffer(this.config.fusionFrames);
    }
  }

  /**
   * Start capturing frames from video element
   */
  start(
    videoElement: HTMLVideoElement,
    onFrame: (frame: CapturedFrame) => Promise<void>
  ): void {
    if (this.running) return;

    this.videoElement = videoElement;
    this.frameHandler = onFrame;
    this.running = true;
    this.frameNumber = 0;
    this.lastFrameTime = performance.now();

    // Initialize capture canvas
    this.initCaptureCanvas();

    // Use requestVideoFrameCallback if available (Chrome 83+, Safari 15.4+)
    // This provides frame-accurate timing synced to video decode
    const videoAny = videoElement as HTMLVideoElement & {
      requestVideoFrameCallback?: (callback: VideoFrameRequestCallback) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    };

    if (typeof videoAny.requestVideoFrameCallback === "function") {
      this.startVideoFrameCallback(videoAny);
    } else {
      // Fallback to requestAnimationFrame
      this.startAnimationFrame();
    }
  }

  /**
   * Stop capturing
   */
  stop(): void {
    this.running = false;

    if (this.frameCallbackId !== null && this.videoElement) {
      const videoAny = this.videoElement as HTMLVideoElement & {
        cancelVideoFrameCallback?: (id: number) => void;
      };
      videoAny.cancelVideoFrameCallback?.(this.frameCallbackId);
      this.frameCallbackId = null;
    }

    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    this.videoElement = null;
    this.frameHandler = null;
    this.fusionBuffer?.clear();
    this.roiTracker.reset();
    this.metrics.reset();
  }

  /**
   * Update ROI based on detection result
   */
  updateROI(box: BoundingBox | null, value: string | null): void {
    if (this.config.enableROI) {
      this.roiTracker.update(box, value);
    }
  }

  /**
   * Record a successful decode for metrics
   */
  recordDecode(latencyMs: number): void {
    this.metrics.recordDecode(latencyMs);
  }

  /**
   * Get current performance metrics
   */
  getMetrics(): ScannerMetrics {
    return this.metrics.getMetrics();
  }

  /**
   * Get current pipeline depth (frames in-flight)
   */
  getPipelineDepth(): number {
    return this.inFlightFrames;
  }

  private initCaptureCanvas(): void {
    // Use OffscreenCanvas for better performance when available
    if (typeof OffscreenCanvas !== "undefined") {
      this.captureCanvas = new OffscreenCanvas(1, 1);
      this.captureCtx = this.captureCanvas.getContext("2d", {
        willReadFrequently: true,
      }) as OffscreenCanvasRenderingContext2D;
    } else {
      this.captureCanvas = document.createElement("canvas");
      this.captureCtx = this.captureCanvas.getContext("2d", {
        willReadFrequently: true,
      });
    }
  }

  private startVideoFrameCallback(
    videoElement: HTMLVideoElement & {
      requestVideoFrameCallback: (callback: VideoFrameRequestCallback) => number;
    }
  ): void {
    const frameInterval = 1000 / this.config.targetFps;
    let lastProcessedTime = 0;

    const onVideoFrame: VideoFrameRequestCallback = (now, metadata) => {
      if (!this.running) return;

      // Throttle to target FPS
      if (now - lastProcessedTime >= frameInterval) {
        lastProcessedTime = now;
        this.processFrame(metadata.width, metadata.height);
      }

      // Schedule next frame
      this.frameCallbackId = videoElement.requestVideoFrameCallback(onVideoFrame);
    };

    this.frameCallbackId = videoElement.requestVideoFrameCallback(onVideoFrame);
  }

  private startAnimationFrame(): void {
    const frameInterval = 1000 / this.config.targetFps;

    const onAnimationFrame = (now: number) => {
      if (!this.running) return;

      // Throttle to target FPS
      if (now - this.lastFrameTime >= frameInterval) {
        this.lastFrameTime = now;

        if (this.videoElement && this.videoElement.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
          const width = this.videoElement.videoWidth;
          const height = this.videoElement.videoHeight;
          if (width > 0 && height > 0) {
            this.processFrame(width, height);
          }
        }
      }

      this.animationFrameId = requestAnimationFrame(onAnimationFrame);
    };

    this.animationFrameId = requestAnimationFrame(onAnimationFrame);
  }

  private async processFrame(videoWidth: number, videoHeight: number): Promise<void> {
    if (!this.running || !this.videoElement || !this.frameHandler) return;
    if (!this.captureCanvas || !this.captureCtx) return;

    // Check pipeline depth - don't queue more frames than allowed
    if (this.inFlightFrames >= this.config.maxPipelineDepth) {
      return;
    }

    this.metrics.recordFrame();
    this.metrics.setResolution(videoWidth, videoHeight);

    const roi = this.config.enableROI ? this.roiTracker.getROI() : null;

    // Calculate capture region
    let srcX = 0, srcY = 0, srcW = videoWidth, srcH = videoHeight;
    
    if (roi) {
      srcX = Math.floor(roi.x * videoWidth);
      srcY = Math.floor(roi.y * videoHeight);
      srcW = Math.floor(roi.width * videoWidth);
      srcH = Math.floor(roi.height * videoHeight);
    }

    // Apply scale factor
    const scale = this.config.processScale;
    const captureW = Math.floor(srcW * scale);
    const captureH = Math.floor(srcH * scale);

    // Resize canvas if needed
    if (this.captureCanvas.width !== captureW || this.captureCanvas.height !== captureH) {
      this.captureCanvas.width = captureW;
      this.captureCanvas.height = captureH;
    }

    // Draw frame to canvas
    this.captureCtx.drawImage(
      this.videoElement,
      srcX, srcY, srcW, srcH,
      0, 0, captureW, captureH
    );

    const timestamp = Date.now();
    const frameNum = this.frameNumber++;

    // Create frame object
    let frame: CapturedFrame;

    if (this.config.preferImageBitmap && typeof createImageBitmap === "function") {
      // Use ImageBitmap for faster GPU transfer
      try {
        const bitmap = await createImageBitmap(this.captureCanvas as ImageBitmapSource);
        frame = {
          image: bitmap,
          timestamp,
          width: captureW,
          height: captureH,
          frameNumber: frameNum,
          roi: roi ?? undefined,
        };
      } catch {
        // Fallback to ImageData
        const imageData = this.captureCtx.getImageData(0, 0, captureW, captureH);
        frame = {
          image: imageData,
          timestamp,
          width: captureW,
          height: captureH,
          frameNumber: frameNum,
          roi: roi ?? undefined,
        };
      }
    } else {
      const imageData = this.captureCtx.getImageData(0, 0, captureW, captureH);
      
      // Apply fusion if enabled
      if (this.fusionBuffer) {
        this.fusionBuffer.addFrame(imageData);
        const fusedFrame = this.fusionBuffer.getFusedFrame();
        frame = {
          image: fusedFrame ?? imageData,
          timestamp,
          width: captureW,
          height: captureH,
          frameNumber: frameNum,
          roi: roi ?? undefined,
        };
      } else {
        frame = {
          image: imageData,
          timestamp,
          width: captureW,
          height: captureH,
          frameNumber: frameNum,
          roi: roi ?? undefined,
        };
      }
    }

    // Increment in-flight counter
    this.inFlightFrames++;
    this.metrics.setPipelineDepth(this.inFlightFrames);

    // Process frame asynchronously
    this.frameHandler(frame)
      .finally(() => {
        this.inFlightFrames--;
        this.metrics.setPipelineDepth(this.inFlightFrames);
        
        // Clean up ImageBitmap
        if (frame.image instanceof ImageBitmap) {
          frame.image.close();
        }
      });
  }
}

/**
 * Helper to get optimal camera constraints for high-performance scanning
 */
export function getHighPerformanceConstraints(preferNative: boolean): MediaStreamConstraints {
  if (preferNative) {
    // Request maximum resolution the device supports
    return {
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 4096 }, // Will be constrained by device max
        height: { ideal: 2160 },
        frameRate: { ideal: 60, min: 30 },
        // Request auto focus and exposure for continuous scanning
        // These improve low-light capture at the hardware level
        // Cast to any since focusMode/exposureMode are non-standard but work in browsers
        ...(({
        focusMode: "continuous",
        exposureMode: "continuous",
      } as Record<string, string>) as unknown as MediaTrackConstraints),
      },
      audio: false,
    } as unknown as MediaStreamConstraints;
  }

  // Standard high-performance: 1080p at 60fps
  return {
    video: {
      facingMode: { ideal: "environment" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
      frameRate: { ideal: 60, min: 30 },
      // Request auto focus and exposure for continuous scanning
      // Cast to any since focusMode/exposureMode are non-standard but work in browsers
      ...(({
        focusMode: "continuous",
        exposureMode: "continuous",
      } as Record<string, string>) as unknown as MediaTrackConstraints),
    },
    audio: false,
  } as unknown as MediaStreamConstraints;
}

/**
 * Type for requestVideoFrameCallback
 */
interface VideoFrameCallbackMetadata {
  presentationTime: DOMHighResTimeStamp;
  expectedDisplayTime: DOMHighResTimeStamp;
  width: number;
  height: number;
  mediaTime: number;
  presentedFrames: number;
  processingDuration?: number;
}

type VideoFrameRequestCallback = (
  now: DOMHighResTimeStamp,
  metadata: VideoFrameCallbackMetadata
) => void;
