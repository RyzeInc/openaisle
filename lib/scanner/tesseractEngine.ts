// lib/scanner/tesseractEngine.ts

import type { ScanResult, ScannerEngine, ScannerStartOptions } from "./types";

type TesseractModule = typeof import("tesseract.js");

export class TesseractPriceEngine implements ScannerEngine {
  private tesseract: TesseractModule | null = null;
  private resultHandlers = new Set<(result: ScanResult) => void>();
  private running = false;
  private intervalId: number | null = null;

  private inFlight = false;

  private async ensureTesseractLoaded(): Promise<TesseractModule> {
    if (!this.tesseract) {
      this.tesseract = await import("tesseract.js");
    }
    return this.tesseract;
  }

  async start(options: ScannerStartOptions): Promise<void> {
    const { kind, videoElement } = options;
    if (kind !== "price") return;
    if (this.running) return;
    this.running = true;

    const tesseract = await this.ensureTesseractLoaded();

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Unable to get 2D context for OCR canvas");

    const scanFrame = async () => {
      if (!this.running) return;
      if (this.inFlight) return;

      if (videoElement.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;

      const vw = videoElement.videoWidth;
      const vh = videoElement.videoHeight;
      if (!vw || !vh) return;

      const dw = videoElement.clientWidth;
      const dh = videoElement.clientHeight;
      if (!dw || !dh) return;

      // ----- ROI matches your viewfinder: w-3/4 max-w-xs (320px) and h-32 (128px) -----
      const roiDisplayW = Math.min(dw * 0.75, 320);
      const roiDisplayH = 128;
      const roiDisplayX = (dw - roiDisplayW) / 2;
      const roiDisplayY = (dh - roiDisplayH) / 2;

      // ----- Map display ROI -> source video coords (because video is object-cover) -----
      const scale = Math.max(dw / vw, dh / vh);
      const drawW = vw * scale;
      const drawH = vh * scale;
      const offsetX = (dw - drawW) / 2;
      const offsetY = (dh - drawH) / 2;

      let srcX = (roiDisplayX - offsetX) / scale;
      let srcY = (roiDisplayY - offsetY) / scale;
      let srcW = roiDisplayW / scale;
      let srcH = roiDisplayH / scale;

      // Clamp to video bounds
      if (srcX < 0) {
        srcW += srcX;
        srcX = 0;
      }
      if (srcY < 0) {
        srcH += srcY;
        srcY = 0;
      }
      if (srcX + srcW > vw) srcW = vw - srcX;
      if (srcY + srcH > vh) srcH = vh - srcY;

      if (srcW <= 0 || srcH <= 0) return;

      canvas.width = Math.max(1, Math.floor(srcW));
      canvas.height = Math.max(1, Math.floor(srcH));

      ctx.drawImage(
        videoElement,
        srcX,
        srcY,
        srcW,
        srcH,
        0,
        0,
        canvas.width,
        canvas.height,
      );

      this.inFlight = true;
      try {
        const result = await tesseract.recognize(canvas, "eng");

        const text = result.data.text ?? "";
        const normalized = text.replace(/\s+/g, " ");

        // Match $3.49 / 3.49 / 3,49
        const match = normalized.match(/\$?\s*(\d+)[\.,](\d{2})/);

        if (match) {
          const value = `${match[1]}.${match[2]}`;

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
      } finally {
        this.inFlight = false;
      }
    };

    // Faster than 1s, but safe because we prevent overlap with inFlight
    this.intervalId = window.setInterval(scanFrame, 500);
  }

  stop(): void {
    this.running = false;

    if (this.intervalId !== null) {
      window.clearInterval(this.intervalId);
      this.intervalId = null;
    }

    this.inFlight = false;
  }

  onResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.add(handler);
  }

  offResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.delete(handler);
  }
}
