// lib/scanner/scanditBarcodeEngine.ts
import {
  DataCaptureView,
  Camera,
  FrameSourceState,
  type DataCaptureContext,
} from "@scandit/web-datacapture-core";
import {
  BarcodeCapture,
  BarcodeCaptureSettings,
  BarcodeCaptureOverlay,
  Symbology,
  type BarcodeCaptureListener,
  type BarcodeCaptureSession,
  type Barcode,
} from "@scandit/web-datacapture-barcode";
import type { ScannerEngine, ScannerStartOptions, ScanResult } from "./types";
import { getScanditContext } from "./scanditCore";

export class ScanditBarcodeEngine implements ScannerEngine {
  private context: DataCaptureContext | null = null;
  private view: DataCaptureView | null = null;
  private capture: BarcodeCapture | null = null;
  private camera: Camera | null = null;
  private overlay: BarcodeCaptureOverlay | null = null;
  private listener: BarcodeCaptureListener | null = null;
  private resultCallback: ((r: ScanResult) => void) | null = null;

  onResult(cb: (r: ScanResult) => void) {
    this.resultCallback = cb;
  }

  offResult(cb: (r: ScanResult) => void) {
    if (this.resultCallback === cb) this.resultCallback = null;
  }

async start(opts: ScannerStartOptions) {
  console.log("[ScanditBarcodeEngine.start] called with opts:", opts);

  try {
    // 1) Get the container element
    const container = opts.videoElement as HTMLElement | null;
    if (!container) {
      throw new Error("No videoElement/container provided to ScanditBarcodeEngine.start");
    }
    console.log("[ScanditBarcodeEngine.start] container OK", container);

    // 2) Initialize Scandit context
    this.context = await getScanditContext();
    console.log("[ScanditBarcodeEngine.start] got context", this.context);

    // 3) Create view and attach to DOM
    this.view = await DataCaptureView.forContext(this.context);
    console.log("[ScanditBarcodeEngine.start] created DataCaptureView", this.view);

    this.view.connectToElement(container);
    console.log("[ScanditBarcodeEngine.start] connected view to element");

    // 4) Camera + settings
    const cameraSettings = BarcodeCapture.recommendedCameraSettings;
    console.log("[ScanditBarcodeEngine.start] camera settings", cameraSettings);

    this.camera = Camera.pickBestGuess();
    console.log("[ScanditBarcodeEngine.start] picked camera", this.camera);

    await this.camera.applySettings(cameraSettings);
    console.log("[ScanditBarcodeEngine.start] applied camera settings");

    await this.context.setFrameSource(this.camera);
    console.log("[ScanditBarcodeEngine.start] set frame source");

    // 5) Capture settings
    const settings = new BarcodeCaptureSettings();
    settings.enableSymbologies([
      Symbology.EAN13UPCA,
      Symbology.Code128,
    ]);
    console.log("[ScanditBarcodeEngine.start] capture settings ready", settings);

    // 6) Capture mode
    this.capture = await BarcodeCapture.forContext(this.context, settings);
    console.log("[ScanditBarcodeEngine.start] created BarcodeCapture", this.capture);

    // 7) Overlay
    this.overlay = await BarcodeCaptureOverlay.withBarcodeCaptureForView(
      this.capture,
      this.view
    );
    console.log("[ScanditBarcodeEngine.start] created overlay", this.overlay);

    // 8) Listener
    this.listener = {
      didScan: (_barcodeCapture, session) => {
        const barcode = session.newlyRecognizedBarcode ?? null;
        const code = barcode?.data ?? "";
        console.log("[ScanditBarcodeEngine] didScan", { code, barcode, session });

        if (code && this.resultCallback) {
          this.resultCallback({
            kind: "barcode",
            value: code,
            timestamp: Date.now(),
          });
        }
      },
    };

    this.capture.addListener(this.listener);
    console.log("[ScanditBarcodeEngine.start] listener added");

    // 9) Turn on camera and mode
    await this.camera.switchToDesiredState(FrameSourceState.On);
    console.log("[ScanditBarcodeEngine.start] camera switched ON");

    await this.capture.setEnabled(true);
    console.log("[ScanditBarcodeEngine.start] capture enabled");

  } catch (e) {
    console.error("[ScanditBarcodeEngine.start] FAILED", e);
    // Re-throw so ScanClient can show a user-friendly error
    throw e;
  }
}

  async stop() {
    if (this.capture) {
      await this.capture.setEnabled(false);
    }
    if (this.camera) {
      await this.camera.switchToDesiredState(FrameSourceState.Off);
    }
  }
}
