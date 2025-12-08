// lib/scanner/scanditEngine.ts
import type { ScannerEngine, ScannerStartOptions, ScanResult } from "./types";

import {
  DataCaptureContext,
  DataCaptureView,
  Camera,
  FrameSourceState,
} from "@scandit/web-datacapture-core";

import {
  BarcodeCapture,
  BarcodeCaptureOverlay,
  BarcodeCaptureSettings,
  Symbology,
  barcodeCaptureLoader,
  type BarcodeCaptureSession,
} from "@scandit/web-datacapture-barcode";

export class ScanditBarcodeEngine implements ScannerEngine {
  private context: DataCaptureContext | null = null;
  private view: DataCaptureView | null = null;
  private capture: BarcodeCapture | null = null;
  private containerEl: HTMLElement | null = null;

  private resultListener: ((result: ScanResult) => void) | null = null;

  async start(options: ScannerStartOptions): Promise<void> {
    const container = options.videoElement as HTMLElement | null;
    if (!container) {
      throw new Error("ScanditBarcodeEngine.start: container element missing");
    }
    this.containerEl = container;

    const licenseKey = process.env.NEXT_PUBLIC_SCANDIT_LICENSE_KEY;
    if (!licenseKey) {
      throw new Error(
        "Missing NEXT_PUBLIC_SCANDIT_LICENSE_KEY. Add it to .env.local."
      );
    }

    // 1) Create context directly with the license key
    this.context = await DataCaptureContext.forLicenseKey(licenseKey, {
      libraryLocation:
        "https://cdn.jsdelivr.net/npm/@scandit/web-datacapture-barcode@8.0.0/sdc-lib/",
      moduleLoaders: [barcodeCaptureLoader()],
    });

    // 2) Attach a view to the container (Scandit will render video + overlay)
    this.view = await DataCaptureView.forContext(this.context);
    this.view.connectToElement(container);

    // 3) Configure camera
    const cameraSettings = BarcodeCapture.recommendedCameraSettings;
    const camera = Camera.pickBestGuess();
    await camera.applySettings(cameraSettings);
    await this.context.setFrameSource(camera);

    const frameSource = this.context.frameSource;
    if (frameSource) {
      await frameSource.switchToDesiredState(FrameSourceState.On);
    }

    // 4) Barcode capture settings
    const settings = new BarcodeCaptureSettings();
    settings.enableSymbologies([
      Symbology.EAN13UPCA,
      Symbology.EAN8,
      Symbology.UPCE,
      Symbology.Code128,
      Symbology.Code39,
      Symbology.QR,
    ]);

    this.capture = await BarcodeCapture.forContext(this.context, settings);

    // 5) Overlay – use Scandit’s built-in viewfinder + styling
    await BarcodeCaptureOverlay.withBarcodeCaptureForView(
      this.capture,
      this.view
    );

    // 6) Forward Scandit events into our ScanResult shape
    this.capture.addListener({
      didScan: async (
        _barcodeCapture: BarcodeCapture,
        session: BarcodeCaptureSession
      ) => {
        const barcode = session.newlyRecognizedBarcode;
        if (!barcode || !barcode.data) return;

        const result: ScanResult = {
          kind: "barcode",
          value: barcode.data,
          raw: barcode,
          timestamp: Date.now(),
        };

        if (this.resultListener) {
          this.resultListener(result);
        }
      },
    });

    await this.capture.setEnabled(true);
  }

  async stop(): Promise<void> {
    // Gracefully stop scanning without blowing away the UI every time
    try {
      if (this.capture) {
        await this.capture.setEnabled(false);
      }
      if (this.context?.frameSource) {
        await this.context.frameSource.switchToDesiredState(
          FrameSourceState.Off
        );
      }
    } finally {
      this.capture = null;
      this.context = null;
      this.view = null;
      this.containerEl = null;
      this.resultListener = null;
    }
  }

  onResult(cb: (result: ScanResult) => void): void {
    this.resultListener = cb;
  }

  offResult(_cb: (result: ScanResult) => void): void {
    // Single listener is enough for our use-case
    this.resultListener = null;
  }
}
