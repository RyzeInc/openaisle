// lib/scanner/scanditEngine.ts
// ScannerEngine implementation that wraps the Scandit Web SDK.
//
// It:
// - creates a DataCaptureContext & Camera
// - sets up BarcodeCapture with Scandit
// - adds Scandit’s default BarcodeCaptureOverlay (bounding boxes)
// - emits ScanResult objects back to your React code

import type { ScanKind, ScanResult, ScannerEngine } from "./types";

import {
  DataCaptureContext,
  Camera,
  FrameSourceState,
  DataCaptureView,
} from "@scandit/web-datacapture-core";

import {
  barcodeCaptureLoader,
  BarcodeCaptureSettings,
  BarcodeCapture,
  BarcodeCaptureOverlay,
  Symbology,
  type BarcodeCaptureListener,
  type BarcodeCaptureSession,
  type Barcode,
} from "@scandit/web-datacapture-barcode";

const SCANDIT_LICENSE_KEY =
  process.env.NEXT_PUBLIC_SCANDIT_LICENSE_KEY ?? "";

// IMPORTANT: set this to your installed Scandit version (check package.json)
const SCANDIT_VERSION = "8.0.0"; // <- update if needed

const LIBRARY_LOCATION = `https://cdn.jsdelivr.net/npm/@scandit/web-datacapture-barcode@${SCANDIT_VERSION}/sdc-lib/`;

type ResultCallback = (result: ScanResult) => void;

export class ScanditBarcodeEngine implements ScannerEngine {
  private context: DataCaptureContext | null = null;
  private camera: Camera | null = null;
  private view: DataCaptureView | null = null;
  private barcodeCapture: BarcodeCapture | null = null;

  private resultCallback: ResultCallback | null = null;
  private initialized = false;
  private running = false;

  private async initIfNeeded(): Promise<void> {
    if (this.initialized) return;

    if (!SCANDIT_LICENSE_KEY) {
      throw new Error(
        "Missing NEXT_PUBLIC_SCANDIT_LICENSE_KEY. Add it to .env.local."
      );
    }

    console.log("[ScanditEngine] Initializing…");

    // 1) Create context & load Scandit engine
    const context = await DataCaptureContext.forLicenseKey(
      SCANDIT_LICENSE_KEY,
      {
        libraryLocation: LIBRARY_LOCATION,
        moduleLoaders: [barcodeCaptureLoader()],
      }
    );
    this.context = context;

    // 2) Set up camera
    const camera = Camera.pickBestGuess();
    this.camera = camera;

    const cameraSettings = BarcodeCapture.recommendedCameraSettings;
    await camera.applySettings(cameraSettings);
    await context.setFrameSource(camera);

    // 3) Configure symbologies
    const settings = new BarcodeCaptureSettings();
    settings.enableSymbologies([
      Symbology.EAN13UPCA,
      Symbology.EAN8,
      Symbology.UPCE,
      Symbology.Code128,
      Symbology.Code39,
      Symbology.QR,
    ]);

    const barcodeCapture = await BarcodeCapture.forContext(context, settings);
    this.barcodeCapture = barcodeCapture;

    const listener: BarcodeCaptureListener = {
      didScan: async (
        mode: BarcodeCapture,
        session: BarcodeCaptureSession
      ) => {
        const barcode: Barcode | null = session.newlyRecognizedBarcode;
        if (!barcode || !barcode.data) return;

        console.log(
          "[ScanditEngine] didScan:",
          barcode.data,
          "symbology:",
          barcode.symbology
        );

        const payload: ScanResult = {
          kind: "barcode",
          value: barcode.data,
          raw: barcode,
          timestamp: Date.now(),
        };

        if (this.resultCallback) {
          this.resultCallback(payload);
        }

        // Temporarily stop scanning after a successful read.
        await mode.setEnabled(false);
      },
    };

    barcodeCapture.addListener(listener);

    this.initialized = true;
    console.log("[ScanditEngine] Initialized");
  }

  // -------- ScannerEngine interface --------

  onResult(cb: ResultCallback): void {
    this.resultCallback = cb;
  }

  offResult(cb: ResultCallback): void {
    if (this.resultCallback === cb) {
      this.resultCallback = null;
    }
  }

  async start(opts: { videoElement: HTMLVideoElement; kind: ScanKind }) {
    if (opts.kind !== "barcode") {
      throw new Error("ScanditBarcodeEngine only supports kind === 'barcode'");
    }
    if (this.running) return;

    if (typeof window === "undefined" || typeof document === "undefined") {
      throw new Error("ScanditBarcodeEngine must run in the browser");
    }

    await this.initIfNeeded();

    const context = this.context;
    if (!context || !this.camera || !this.barcodeCapture) {
      throw new Error("Scandit context/camera not initialized");
    }

    // Attach Scandit DataCaptureView into the same container as your <video>.
    const container =
      opts.videoElement.parentElement ?? document.body;

    if (!this.view) {
      const view = await DataCaptureView.forContext(context);
      this.view = view;
      view.connectToElement(container);

      // Add Scandit’s default overlay (bounding boxes / feedback)
      await BarcodeCaptureOverlay.withBarcodeCaptureForView(
        this.barcodeCapture,
        view
      );
    } else {
      await this.view.setContext(context);
    }

    console.log("[ScanditEngine] Starting camera / capture…");

    await context.frameSource?.switchToDesiredState(FrameSourceState.On);
    await this.barcodeCapture.setEnabled(true);

    this.running = true;
    console.log("[ScanditEngine] Running");
  }

  async stop(): Promise<void> {
    if (!this.running) return;

    console.log("[ScanditEngine] Stopping…");

    if (this.barcodeCapture) {
      await this.barcodeCapture.setEnabled(false);
    }
    if (this.context?.frameSource) {
      await this.context.frameSource.switchToDesiredState(
        FrameSourceState.Off
      );
    }

    this.running = false;
    console.log("[ScanditEngine] Stopped");
  }
}
