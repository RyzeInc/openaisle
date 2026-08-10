// lib/scanner/visionPriceEngine.ts
//
// Shelf-label price engine. Single path for ALL devices (desktop + iOS):
//   capture frame -> downscale -> POST /api/ml/ocr-image (Groq vision) -> rich label
//
// Deliberate capture-button UX (one vision call per tap), not continuous — a
// vision call per frame would be slow, costly, and rate-limited. Replaces the
// old on-device ONNX recognizer (line-recognizer on a full frame) which was
// unreliable and failed silently.

import type { ScannerEngine, ScannerStartOptions, ScanResult } from "./types";
import { readShelfLabel, resolveLabelProviders } from "./labelProvider";
import { shelfLabelCache } from "./labelCache";

type ResultCallback = (result: ScanResult) => void;

// Capture a centered region comfortably larger than the on-screen price frame,
// then downscale so the longest edge fits MAX_EDGE (image tokens dominate
// latency/cost — smaller image = faster, cheaper, still readable).
const REGION_W = 0.86; // fraction of video width
const REGION_H = 0.6; // fraction of video height
// 768px longest edge: validated to read tags accurately while roughly halving
// prompt tokens vs a larger image (~2.4k vs ~5.3k) — critical on Groq's
// 8000 tokens/min free tier. See [[groq-vision-constraints]].
const MAX_EDGE = 768;

export class VisionPriceEngine implements ScannerEngine {
  private videoElement: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private running = false;
  private pendingScan = false;
  private resultCallback: ResultCallback | null = null;
  private lastCapturedImageData: ImageData | null = null;

  // Always capture-button mode: one deliberate vision call per tap.
  readonly useCaptureButton = true;

  async start(options: ScannerStartOptions): Promise<void> {
    this.videoElement = options.videoElement;
    this.canvas = document.createElement("canvas");
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
    if (!this.ctx) throw new Error("Failed to create canvas context");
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

  /** Cache effectiveness — surfaced in dev overlay / admin diagnostics. */
  getCacheStats() {
    return shelfLabelCache.getStats();
  }

  stop(): void {
    this.running = false;
    this.pendingScan = false;
    this.videoElement = null;
    this.canvas = null;
    this.ctx = null;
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
    const ctx = this.ctx;
    if (!video || !canvas || !ctx) return;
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
      // Centered capture region.
      const rw = Math.floor(vw * REGION_W);
      const rh = Math.floor(vh * REGION_H);
      const srcX = Math.floor((vw - rw) / 2);
      const srcY = Math.floor((vh - rh) / 2);

      // Downscale so the longest edge <= MAX_EDGE.
      const scale = Math.min(1, MAX_EDGE / Math.max(rw, rh));
      const tw = Math.max(1, Math.round(rw * scale));
      const th = Math.max(1, Math.round(rh * scale));

      canvas.width = tw;
      canvas.height = th;
      ctx.drawImage(video, srcX, srcY, rw, rh, 0, 0, tw, th);

      const imageData = ctx.getImageData(0, 0, tw, th);
      this.lastCapturedImageData = imageData;

      // Provider chain: perceptual cache → our own on-device model (when
      // trained) → vision API. Swapping in our model is a file drop, not a
      // code change — see lib/scanner/labelProvider.ts.
      const read = await readShelfLabel(imageData);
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

      if (read.cached) {
        console.log(`[VisionPrice] cache hit — 0ms, no inference`);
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
          error: "Couldn't read a price on that tag — reposition and try again.",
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
