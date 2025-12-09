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
    const container = opts.videoElement as HTMLElement;

    // 1) Context
    this.context = await getScanditContext();

    // 2) View
    this.view = await DataCaptureView.forContext(this.context);
    this.view.connectToElement(container);

    // 3) Camera + recommended settings
    const cameraSettings = BarcodeCapture.recommendedCameraSettings;
    this.camera = Camera.pickBestGuess();
    await this.camera.applySettings(cameraSettings);
    await this.context.setFrameSource(this.camera);

    // 4) Settings & symbologies
    const settings = new BarcodeCaptureSettings();
    settings.enableSymbologies([
      Symbology.EAN13UPCA,
      Symbology.Code128,
    ]);

    // 5) Capture mode
    this.capture = await BarcodeCapture.forContext(this.context, settings);

    // 6) Overlay
    this.overlay = await BarcodeCaptureOverlay.withBarcodeCaptureForView(
      this.capture,
      this.view
    );

    // 7) Listener
    this.listener = {
      didScan: (
        _barcodeCapture: BarcodeCapture,
        session: BarcodeCaptureSession
      ) => {
        const barcode: Barcode | null = session.newlyRecognizedBarcode ?? null;
        const code = barcode?.data ?? "";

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

    // 8) Start camera + mode
    await this.camera.switchToDesiredState(FrameSourceState.On);
    await this.capture.setEnabled(true);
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
