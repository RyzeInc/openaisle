// lib/scanner/tesseractEngine.ts

import type {
  ScanResult,
  ScannerEngine,
  ScannerStartOptions,
} from "./types";

type TesseractModule = typeof import("tesseract.js");

export class TesseractPriceEngine implements ScannerEngine {
  private tesseract: TesseractModule | null = null;
  private resultHandlers = new Set<(result: ScanResult) => void>();
  private running = false;
  private intervalId: number | null = null;

  private async ensureTesseractLoaded(): Promise<TesseractModule> {
    if (!this.tesseract) {
      this.tesseract = await import("tesseract.js");
    }
    return this.tesseract;
  }

  async start(options: ScannerStartOptions): Promise<void> {
    const { kind, videoElement } = options;

    if (kind !== "price") {
      // This engine is only for OCR price extraction.
      return;
    }

    if (this.running) return;
    this.running = true;

    const tesseract = await this.ensureTesseractLoaded();

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("Unable to get 2D context for OCR canvas");
    }

    const scanFrame = async () => {
      if (!this.running) return;
      if (videoElement.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
        return;
      }

      const width = videoElement.videoWidth;
      const height = videoElement.videoHeight;

      if (!width || !height) return;

      canvas.width = width;
      canvas.height = height;

      // v0: OCR the full frame. Later we crop to a guide box.
      ctx.drawImage(videoElement, 0, 0, width, height);

      try {
        const result = await tesseract.recognize(canvas, "eng");

        const text = result.data.text ?? "";
        const normalized = text.replace(/\s+/g, " ");

        // Simple price pattern: $3.49 or 3.49
        const match = normalized.match(/\$?\s*(\d+\.\d{2})/);

        if (match && match[1]) {
          const value = match[1];

          const scanResult: ScanResult = {
            kind: "price",
            value,
            raw: result,
            confidence: result.data.confidence,
            timestamp: Date.now(),
          };

          this.resultHandlers.forEach((handler) => handler(scanResult));
        }
      } catch (err) {
        console.error("Tesseract OCR error:", err);
      }
    };

    // Run OCR roughly once per second for v0 (tune later).
    this.intervalId = window.setInterval(scanFrame, 1000);
  }

  stop(): void {
    this.running = false;

    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  onResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.add(handler);
  }

  offResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.delete(handler);
  }
}
