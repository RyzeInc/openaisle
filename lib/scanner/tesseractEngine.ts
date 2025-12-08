// lib/scanner/tesseractEngine.ts

import { createWorker, type Worker } from "tesseract.js";
import type { ScannerEngine, ScannerStartOptions, ScanResult } from "./types";

export class TesseractPriceEngine implements ScannerEngine {
  private worker: Worker | null = null;
  private running = false;
  private intervalId: number | null = null;
  private resultListener: ((res: ScanResult) => void) | null = null;

  onResult(cb: (res: ScanResult) => void): void {
    this.resultListener = cb;
  }

  offResult(_cb: (res: ScanResult) => void): void {
    this.resultListener = null;
  }

  async start(options: ScannerStartOptions): Promise<void> {
    if (this.running) return;

    // This may be a <video> (old flow) or a Scandit container <div> (new flow)
    const hostEl = options.videoElement as any as HTMLElement | HTMLVideoElement;

    let videoEl: HTMLVideoElement | null = null;

    if (hostEl instanceof HTMLVideoElement) {
      // direct video element
      videoEl = hostEl;
    } else if (hostEl instanceof HTMLElement) {
      // Scandit’s DataCaptureView renders an internal <video>
      videoEl = hostEl.querySelector("video");
    }

    if (!videoEl) {
      throw new Error(
        "TesseractPriceEngine: no <video> element found inside the provided container."
      );
    }

    // Prepare canvas for grabbing frames
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("TesseractPriceEngine: cannot get 2D canvas context.");
    }

    // Set up Tesseract worker
    // In your version, createWorker expects a language string/array,
    // not an options object with { logger: ... }.
    this.worker = await createWorker("eng");

    this.running = true;

    const captureAndRecognize = async () => {
      if (!this.running || !this.worker) return;
      if (!videoEl!.videoWidth || !videoEl!.videoHeight) return;

      // Sync canvas to current video frame size
      canvas.width = videoEl!.videoWidth;
      canvas.height = videoEl!.videoHeight;

      // Crop a central horizontal band where the price is likely to be
      const cropHeight = Math.floor(canvas.height * 0.25);
      const cropY = Math.floor((canvas.height - cropHeight) / 2);

      ctx.drawImage(
        videoEl!,
        0,
        cropY,
        canvas.width,
        cropHeight,
        0,
        0,
        canvas.width,
        cropHeight
      );

      const {
        data: { text },
      } = await this.worker.recognize(canvas);

      if (!text) return;

      const cleaned = text.replace(/\s+/g, "");
      const match = cleaned.match(/(\d{1,3}(?:[.,]\d{2}))/);

      if (!match) return;

      const rawPrice = match[1];
      const normalized = rawPrice.replace(",", ".");

      const result: ScanResult = {
        kind: "price",
        value: normalized,
        raw: { text },
        timestamp: Date.now(),
      };

      if (this.resultListener) {
        this.resultListener(result);
      }
    };

    // Run OCR roughly once per second, state machine handles stability
    this.intervalId = window.setInterval(() => {
      void captureAndRecognize();
    }, 900);
  }

  async stop(): Promise<void> {
    this.running = false;

    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }

    if (this.worker) {
      await this.worker.terminate();
      this.worker = null;
    }

    this.resultListener = null;
  }
}
