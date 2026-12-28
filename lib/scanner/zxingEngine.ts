// lib/scanner/zxingEngine.ts
//
// Live barcode scanning. Only the area inside the on-screen focus box is
// decoded, so a neighbouring tag can't be picked up by accident, and the small
// crop is quick enough to run on a full-HD frame.

import type { ScanResult, ScannerEngine, ScannerStartOptions } from "./types";
import type { BrowserMultiFormatReader } from "@zxing/browser";
import { clampRect, elementRectInVideo, grabFrame, padRect, type Rect } from "./focusBox";
import { traceBarcode, type BarcodeOutline } from "./barcodeOutline";
import { openRearCamera } from "./rearCamera";
import { expandUpcE } from "../barcodeUtils";

/** Pause between attempts. Keeps the preview smooth and the phone cool. */
const SCAN_INTERVAL_MS = 40;
/** Each attempt holds up the screen, so the first waits until it has been drawn. */
const SETTLE_MS = 300;
const MAX_DECODE_EDGE = 1200;
/** Plenty for drawing an outline, and quick to look through. */
const OUTLINE_EDGE = 600;
/** BarcodeFormat.UPC_E. The library is loaded on demand, so its enum isn't at hand. */
const UPC_E = 15;

async function createReader(): Promise<BrowserMultiFormatReader> {
  const [zxing, lib] = await Promise.all([import("@zxing/browser"), import("@zxing/library")]);
  const hints = new Map();
  hints.set(lib.DecodeHintType.POSSIBLE_FORMATS, [
    lib.BarcodeFormat.UPC_A,
    lib.BarcodeFormat.UPC_E,
    lib.BarcodeFormat.EAN_13,
    lib.BarcodeFormat.EAN_8,
    lib.BarcodeFormat.CODE_128,
    // Electronic shelf labels print a QR/DataMatrix that is far easier to
    // decode than their tiny text.
    lib.BarcodeFormat.QR_CODE,
    lib.BarcodeFormat.DATA_MATRIX,
  ]);
  // Affordable because only the focus box is decoded.
  hints.set(lib.DecodeHintType.TRY_HARDER, true);
  return new zxing.BrowserMultiFormatReader(hints);
}

export class ZXingBarcodeEngine implements ScannerEngine {
  private reader: BrowserMultiFormatReader | null = null;
  private resultHandlers = new Set<(result: ScanResult) => void>();
  private options: ScannerStartOptions | null = null;
  private stream: MediaStream | null = null;
  private starting: Promise<void> | null = null;
  private timer: number | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private outlineCanvas: HTMLCanvasElement | null = null;
  private resuming = false;
  private decodeFrom = 0;
  /** The middle of the box was just tried, so the whole box is next. */
  private tryWhole = false;
  /** Bumped by stop(), so a start still in progress knows it was cancelled. */
  private session = 0;

  async start(options: ScannerStartOptions): Promise<void> {
    if (options.kind !== "barcode") return;
    this.options = options;

    if (this.starting) await this.starting;
    if (this.stream) {
      // Already running. The <video> is replaced when the camera screen is
      // hidden and shown again (adding a product by hand does this), and the
      // new one needs the live picture handed to it.
      await this.attach();
      return;
    }

    this.starting = this.open();
    try {
      await this.starting;
    } finally {
      this.starting = null;
    }
  }

  private async open(): Promise<void> {
    const session = this.session;
    const [reader, stream] = await Promise.all([
      this.reader ?? createReader(),
      openRearCamera(),
    ]);
    this.reader = reader;
    if (session !== this.session) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    this.stream = stream;
    await this.attach();
    this.schedule();
  }

  private async attach(): Promise<void> {
    const video = this.options?.videoElement;
    if (!video || !this.stream || video.srcObject === this.stream) return;
    video.srcObject = this.stream;
    // Rejects if the element is replaced mid-start. keepPlaying() covers that.
    await video.play().catch(() => {});
  }

  /** Phones pause the picture when the app is left, or before it has begun. */
  private keepPlaying(): void {
    const video = this.options?.videoElement;
    if (!video?.paused || !video.srcObject || this.resuming) return;
    this.resuming = true;
    void video
      .play()
      .catch(() => {})
      .finally(() => (this.resuming = false));
  }

  private schedule(): void {
    this.timer = window.setTimeout(() => {
      this.keepPlaying();
      this.scanFrame();
      if (this.stream) this.schedule();
    }, SCAN_INTERVAL_MS);
  }

  private scanFrame(): void {
    const { videoElement: video, getFocusElement, shouldDecode } = this.options ?? {};
    if (!video || !this.reader || video.readyState < 2 || !video.videoWidth) return;
    if (shouldDecode && !shouldDecode()) {
      this.decodeFrom = Date.now() + SETTLE_MS;
      this.tryWhole = false;
      return;
    }
    if (Date.now() < this.decodeFrom) return;

    const frame = { w: video.videoWidth, h: video.videoHeight };
    const focus = getFocusElement?.();
    const box = focus ? elementRectInVideo(focus, video) : null;
    if (!box) {
      this.decodeArea(video, { x: 0, y: 0, ...frame });
      return;
    }
    // The box is wide enough to hold part of the next tag too, and the decoder
    // would take whichever is leftmost. So the middle gets first go. One area at
    // a time, so a tap never waits for both.
    if (!this.tryWhole) {
      this.tryWhole = !this.decodeArea(video, padRect(box, -0.18, 0, frame));
      return;
    }
    this.tryWhole = false;
    // A little slack, so a barcode touching the edge of the box still counts.
    this.decodeArea(video, padRect(box, 0.05, 0.05, frame));
  }

  /** Look for a barcode in one part of the picture. True if one was found. */
  private decodeArea(video: HTMLVideoElement, area: Rect): boolean {
    this.canvas ??= document.createElement("canvas");
    const ctx = grabFrame(video, area, MAX_DECODE_EDGE, this.canvas);
    if (!ctx || !this.reader) return false;

    let result;
    try {
      result = this.reader.decodeFromCanvas(this.canvas);
    } catch {
      return false; // No barcode in this frame, which is the usual case.
    }

    const scale = area.w / this.canvas.width;
    const points = result.getResultPoints() ?? [];
    const xs = points.map((p) => p.getX());
    const ys = points.map((p) => p.getY());
    const scan: ScanResult = {
      kind: "barcode",
      value: result.getBarcodeFormat() === UPC_E ? expandUpcE(result.getText()) : result.getText(),
      raw: result,
      timestamp: Date.now(),
      frameRect: points.length
        ? {
            x: area.x + Math.min(...xs) * scale,
            y: area.y + Math.min(...ys) * scale,
            w: (Math.max(...xs) - Math.min(...xs)) * scale,
            h: (Math.max(...ys) - Math.min(...ys)) * scale,
          }
        : undefined,
    };
    // Two points on one row is an ordinary barcode, read left to right.
    if (scan.frameRect && points.length === 2 && Math.abs(ys[0] - ys[1]) < 1) {
      scan.outline = this.outline(video, scan.frameRect);
    }
    this.resultHandlers.forEach((h) => h(scan));
    return true;
  }

  /** Looks past the focus box, since the bars may run on outside it. */
  private outline(video: HTMLVideoElement, line: Rect): BarcodeOutline | undefined {
    const around = clampRect(
      { x: line.x - line.w * 0.3, y: line.y - line.w, w: line.w * 1.6, h: line.w * 2 },
      { w: video.videoWidth, h: video.videoHeight },
    );
    this.outlineCanvas ??= document.createElement("canvas");
    const ctx = grabFrame(video, around, OUTLINE_EDGE, this.outlineCanvas);
    if (!ctx) return undefined;
    const { width, height } = this.outlineCanvas;
    const scale = around.w / width;
    const x0 = (line.x - around.x) / scale;
    const o = traceBarcode(
      ctx.getImageData(0, 0, width, height),
      x0,
      x0 + line.w / scale,
      Math.round((line.y - around.y) / scale),
    );
    return {
      cx: around.x + o.cx * scale,
      cy: around.y + o.cy * scale,
      w: o.w * scale,
      h: o.h * scale,
      angle: o.angle,
    };
  }

  stop(): void {
    this.session++;
    if (this.timer !== null) window.clearTimeout(this.timer);
    this.timer = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    const video = this.options?.videoElement;
    if (video) video.srcObject = null;
  }

  onResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.add(handler);
  }

  offResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.delete(handler);
  }
}
