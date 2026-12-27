// lib/scanner/visionPriceEngine.ts
//
// Shelf-label price engine. Single path for ALL devices (desktop + iOS):
//   capture the focus box -> downscale -> POST /api/ml/ocr-image -> rich label
//
// Deliberate capture-button UX (one vision call per tap), not continuous — a
// vision call per frame would be slow, costly, and rate-limited. Replaces the
// old on-device ONNX recognizer (line-recognizer on a full frame) which was
// unreliable and failed silently.

import type { ScannerEngine, ScannerStartOptions, ScanResult } from "./types";
import { readShelfLabel, resolveLabelProviders } from "./labelProvider";
import { shelfLabelCache } from "./labelCache";
import { elementRectInVideo, grabFrame, padRect } from "./focusBox";

type ResultCallback = (result: ScanResult) => void;

/** Longest edge sent to the reader. Keeps small unit-price text legible. */
export const TAG_IMAGE_MAX_EDGE = 1280;

export class VisionPriceEngine implements ScannerEngine {
  private videoElement: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private getFocusElement: ScannerStartOptions["getFocusElement"];
  private tag: { upc?: string; productName?: string } = {};
  private running = false;
  private pendingScan = false;
  private resultCallback: ResultCallback | null = null;
  private lastCapturedImageData: ImageData | null = null;

  // Always capture-button mode: one deliberate vision call per tap.
  readonly useCaptureButton = true;

  async start(options: ScannerStartOptions): Promise<void> {
    this.videoElement = options.videoElement;
    this.canvas = document.createElement("canvas");
    this.getFocusElement = options.getFocusElement;
    this.running = true;

    // Warm up provider detection now (probes for our own on-device model) so
    // the first capture doesn't pay for it.
    void resolveLabelProviders()
      .then((chain) => {
        console.log(
          `[VisionPrice] Ready (capture-button mode) — providers: ${chain
            .map((p) => p.name)
            .join(" → ")}`
        );
      })
      .catch(() => console.log("[VisionPrice] Ready (capture-button mode)"));
  }

  /** Which product's tag is about to be read. */
  setTag(tag: { upc?: string; productName?: string }): void {
    this.tag = tag;
  }

  /** Cache effectiveness — surfaced in dev overlay / admin diagnostics. */
  getCacheStats() {
    return shelfLabelCache.getStats();
  }

  stop(): void {
    this.running = false;
    this.pendingScan = false;
    this.videoElement = null;
    this.canvas = null;
  }

  onResult(cb: ResultCallback): void {
    this.resultCallback = cb;
  }

  offResult(): void {
    this.resultCallback = null;
  }

  getLastCapturedImage(): ImageData | null {
    return this.lastCapturedImageData;
  }

  /** Triggered by the capture button. Returns false if busy/unavailable. */
  async captureNow(): Promise<boolean> {
    if (!this.running || this.pendingScan) return false;
    await this.performScan();
    return true;
  }

  private emit(result: ScanResult): void {
    this.resultCallback?.(result);
  }

  private async performScan(): Promise<void> {
    const video = this.videoElement;
    const canvas = this.canvas;
    if (!video || !canvas) return;
    if (video.readyState < 2) {
      this.emit({
        kind: "error",
        value: "",
        timestamp: Date.now(),
        confidence: 0,
        error: "Camera isn't ready yet — hold steady and try again.",
      });
      return;
    }

    const { videoWidth: vw, videoHeight: vh } = video;
    if (vw === 0 || vh === 0) return;

    this.pendingScan = true;
    const startTime = performance.now();

    try {
      // What's in the focus box, plus a little room for a tag that overflows it.
      const frame = { w: vw, h: vh };
      const focus = this.getFocusElement?.();
      const box = (focus && elementRectInVideo(focus, video)) || { x: 0, y: vh * 0.3, w: vw, h: vh * 0.4 };
      const ctx = grabFrame(video, padRect(box, 0.06, 0.1, frame), TAG_IMAGE_MAX_EDGE, canvas);
      if (!ctx) throw new Error("Failed to create canvas context");
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      this.lastCapturedImageData = imageData;

      // Provider chain: perceptual cache → our own on-device model (when
      // trained) → vision API. Swapping in our model is a file drop, not a
      // code change — see lib/scanner/labelProvider.ts.
      // A tap means "read it again", so never answer it from the cache.
      const read = await readShelfLabel(imageData, { ...this.tag, useCache: false });
      const latencyMs = read.latencyMs || performance.now() - startTime;
      const label = read.label;

      if (read.error && !label) {
        this.emit({
          kind: "error",
          value: "",
          timestamp: Date.now(),
          confidence: 0,
          imageData,
          latencyMs,
          error: read.error,
        });
        return;
      }

      if (!label || label.displayPrice == null) {
        // Model responded but couldn't read a price — capture for training + toast.
        this.emit({
          kind: "failed-price-extraction",
          value: "",
          timestamp: Date.now(),
          confidence: label?.confidence ?? 0,
          imageData,
          label: label ?? undefined,
          latencyMs,
          error: "Couldn't read a price on that tag. Move closer and try again, or type it.",
        });
        console.log(`[VisionPrice] no price read in ${latencyMs.toFixed(0)}ms`);
        return;
      }

      const priceStr = String(label.displayPrice);
      console.log(
        `[VisionPrice] $${priceStr} basis=${label.displayBasis} unit=${label.unitPrice}/${label.unitBasis} ` +
          `promo=${label.promo?.text ?? "-"} in ${latencyMs.toFixed(0)}ms via ${read.provider}`,
      );

      this.emit({
        kind: "price",
        value: priceStr,
        raw: label.productName ?? priceStr,
        confidence: label.confidence,
        timestamp: Date.now(),
        latencyMs,
        imageData,
        label,
        // Backward-compatible flat price data.
        priceData: {
          displayPrice: priceStr,
          unitPrice: label.unitPrice != null ? String(label.unitPrice) : null,
          unitBasis: label.unitBasis,
          promoText: label.promo?.text ?? null,
        },
      });
    } catch (err) {
      console.error("[VisionPrice] scan error:", err);
      this.emit({
        kind: "error",
        value: "",
        timestamp: Date.now(),
        confidence: 0,
        error: "Something went wrong reading the tag. Try again.",
      });
    } finally {
      this.pendingScan = false;
    }
  }
}
