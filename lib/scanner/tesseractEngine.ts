// lib/scanner/tesseractEngine.ts

import Tesseract from "tesseract.js";
import type { ScanKind, ScanResult, ScannerEngine } from "./types";

export class TesseractPriceEngine implements ScannerEngine {
  private resultCallback: ((result: ScanResult) => void) | null = null;
  private running = false;
  private processing = false;

  private videoElement: HTMLVideoElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;
  private intervalId: number | null = null;

  // --- ScannerEngine interface ---

  onResult(cb: (result: ScanResult) => void): void {
    this.resultCallback = cb;
  }

  offResult(cb: (result: ScanResult) => void): void {
    if (this.resultCallback === cb) {
      this.resultCallback = null;
    }
  }

  async start(opts: { videoElement: HTMLVideoElement; kind: ScanKind }): Promise<void> {
    if (opts.kind !== "price") {
      throw new Error("TesseractPriceEngine only supports kind === 'price'");
    }

    this.videoElement = opts.videoElement;

    if (!this.canvas) {
      this.canvas = document.createElement("canvas");
      this.ctx = this.canvas.getContext("2d");
    }

    this.running = true;

    // Clear any previous loop
    if (this.intervalId != null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }

    // Poll the video and run OCR every ~800ms
    this.intervalId = window.setInterval(() => {
      void this.captureAndRecognize();
    }, 800);
  }

  async stop(): Promise<void> {
    this.running = false;
    if (this.intervalId != null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  // --- Internal helpers ---

  private async captureAndRecognize(): Promise<void> {
    if (!this.running || this.processing) return;

    const video = this.videoElement;
    const canvas = this.canvas;
    const ctx = this.ctx;

    if (!video || !canvas || !ctx) return;
    if (video.readyState < 2) return; // not ready

    this.processing = true;
    try {
      const vw = video.videoWidth;
      const vh = video.videoHeight;

      if (!vw || !vh) {
        this.processing = false;
        return;
      }

      canvas.width = vw;
      canvas.height = vh;
      ctx.drawImage(video, 0, 0, vw, vh);

      const result = await Tesseract.recognize(canvas, "eng");
      const text = result.data.text ?? "";

      // Very simple price pattern: digits + . + 2 decimals (e.g. 3.49)
      const match = text.match(/(\d+\.\d{2})/);
      if (match && this.resultCallback) {
        const price = match[1];

        const payload: ScanResult = {
          kind: "price",
          value: price,
          raw: result,      // full Tesseract result in raw
          timestamp: Date.now(),
        };

        this.resultCallback(payload);
      }
    } catch (err) {
      console.error("Tesseract price OCR error:", err);
    } finally {
      this.processing = false;
    }
  }
}
