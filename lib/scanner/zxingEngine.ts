// lib/scanner/zxingEngine.ts

import type { ScanResult, ScannerEngine, ScannerStartOptions } from "./types";
import type { IScannerControls } from "@zxing/browser";

type ZXingModule = typeof import("@zxing/browser");

export class ZXingBarcodeEngine implements ScannerEngine {
  private zxing: ZXingModule | null = null;
  private controls: IScannerControls | null = null;
  private resultHandlers = new Set<(result: ScanResult) => void>();
  private running = false;

  private stream: MediaStream | null = null;

  private async ensureZXingLoaded(): Promise<ZXingModule> {
    if (!this.zxing) this.zxing = await import("@zxing/browser");
    return this.zxing;
  }

  async start(options: ScannerStartOptions): Promise<void> {
    const { kind, videoElement } = options;
    if (kind !== "barcode") return;
    if (this.running) return;
    this.running = true;

    const zxing = await this.ensureZXingLoaded();

    // Optional: restrict formats (faster). Safe even if @zxing/library isn't installed.
    let hints: unknown = undefined;
    try {
      const lib = await import("@zxing/library");
      const h = new Map();
      h.set(lib.DecodeHintType.POSSIBLE_FORMATS, [
        lib.BarcodeFormat.UPC_A,
        lib.BarcodeFormat.UPC_E,
        lib.BarcodeFormat.EAN_13,
        lib.BarcodeFormat.EAN_8,
        lib.BarcodeFormat.CODE_128,
      ]);
      h.set(lib.DecodeHintType.TRY_HARDER, false);
      hints = h;
    } catch {
      // no-op
    }

    const reader = new zxing.BrowserMultiFormatReader(hints as any, {
      // Make repeat reads happen ASAP
      delayBetweenScanAttempts: 0,
      delayBetweenScanSuccess: 0,
    });

    const onDecode = (result: any, _error: any, controls?: IScannerControls) => {
      if (!this.controls && controls) this.controls = controls;
      if (!result) return;

      const text = typeof result.getText === "function" ? result.getText() : "";
      if (!text) return;

      const scanResult: ScanResult = {
        kind: "barcode",
        value: text,
        raw: result,
        confidence: undefined,
        timestamp: Date.now(),
      };

      this.resultHandlers.forEach((h) => h(scanResult));
    };

    const constraints: MediaStreamConstraints = {
      video: {
        facingMode: { ideal: "environment" },
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30, max: 60 },
      },
      audio: false,
    };

    const anyReader = reader as any;

    // Prefer decodeFromConstraints if available
    if (typeof anyReader.decodeFromConstraints === "function") {
      this.controls = await anyReader.decodeFromConstraints(
        constraints,
        videoElement,
        onDecode
      );
      return;
    }

    // Fallback: manual stream + decode
    this.stream = await navigator.mediaDevices.getUserMedia(constraints);
    videoElement.srcObject = this.stream;
    await videoElement.play();

    if (typeof anyReader.decodeFromVideoElement === "function") {
      this.controls = await anyReader.decodeFromVideoElement(videoElement, onDecode);
    } else {
      this.controls = await reader.decodeFromVideoDevice(undefined, videoElement, onDecode);
    }
  }

  stop(): void {
    this.running = false;

    if (this.controls) {
      this.controls.stop();
      this.controls = null;
    }

    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
  }

  onResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.add(handler);
  }

  offResult(handler: (result: ScanResult) => void): void {
    this.resultHandlers.delete(handler);
  }
}
