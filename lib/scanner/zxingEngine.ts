// lib/scanner/zxingEngine.ts
//
// Live barcode scanning. Only the area inside the on-screen focus box is
// decoded, so a neighbouring tag can't be picked up by accident, and the small
// crop is quick enough to run on a full-HD frame.

import type { ScanResult, ScannerEngine, ScannerStartOptions } from "./types";
import type { BrowserMultiFormatReader } from "@zxing/browser";
import { elementRectInVideo, grabFrame, padRect, type Rect } from "./focusBox";
import { openRearCamera } from "./rearCamera";
import { expandUpcE } from "../barcodeUtils";

/** Pause between attempts. Keeps the preview smooth and the phone cool. */
const SCAN_INTERVAL_MS = 80;
const MAX_DECODE_EDGE = 1200;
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
    // Rejects if the element is replaced mid-start; autoplay covers that.
    await video.play().catch(() => {});
  }

  private schedule(): void {
    this.timer = window.setTimeout(() => {
      this.scanFrame();
      if (this.stream) this.schedule();
    }, SCAN_INTERVAL_MS);
  }

  private scanFrame(): void {
    const { videoElement: video, getFocusElement, shouldDecode } = this.options ?? {};
    if (!video || !this.reader || video.readyState < 2 || !video.videoWidth) return;
    if (shouldDecode && !shouldDecode()) return;

    const frame = { w: video.videoWidth, h: video.videoHeight };
    const focus = getFocusElement?.();
    const box = focus ? elementRectInVideo(focus, video) : null;
    // A little slack, so a barcode touching the edge of the box still counts.
    const area: Rect = box ? padRect(box, 0.05, 0.15, frame) : { x: 0, y: 0, ...frame };

    this.canvas ??= document.createElement("canvas");
    if (!grabFrame(video, area, MAX_DECODE_EDGE, this.canvas)) return;

    let result;
    try {
      result = this.reader.decodeFromCanvas(this.canvas);
    } catch {
      return; // No barcode in this frame, which is the usual case.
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
    this.resultHandlers.forEach((h) => h(scan));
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
