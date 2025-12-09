// lib/scanner/scanditLabelEngine.ts
import {
  DataCaptureView,
  Camera,
  FrameSourceState,
  RectangularViewfinder,
  RectangularViewfinderStyle,
  type DataCaptureContext,
} from "@scandit/web-datacapture-core";
import {
  LabelCapture,
  LabelCaptureBasicOverlay,
  LabelCaptureSettingsBuilder,
  LabelDefinitionBuilder,
  UnitPriceTextBuilder,
  type LabelCaptureSession,
} from "@scandit/web-datacapture-label";
import type { ScannerEngine, ScannerStartOptions, ScanResult } from "./types";
import { getScanditContext } from "./scanditCore";

function normalizePrice(s: string) {
  const clean = s.replace(/[^0-9.,]/g, "").replace(",", ".").trim();
  const m = clean.match(/\d+(\.\d{1,2})?/);
  return m ? m[0] : null;
}

export class ScanditLabelPriceEngine implements ScannerEngine {
  private context: DataCaptureContext | null = null;
  private view: DataCaptureView | null = null;
  private capture: LabelCapture | null = null;
  private camera: Camera | null = null;
  private overlay: LabelCaptureBasicOverlay | null = null;
  private resultCallback: ((r: ScanResult) => void) | null = null;

  onResult(cb: (r: ScanResult) => void) {
    this.resultCallback = cb;
  }

  offResult(cb: (r: ScanResult) => void) {
    if (this.resultCallback === cb) this.resultCallback = null;
  }

  async start(opts: ScannerStartOptions) {
    // adjust depending on what your ScannerStartOptions actually uses
    const container = opts.containerElement as HTMLElement;

    // 1) Context
    this.context = await getScanditContext();

    // 2) View
    this.view = await DataCaptureView.forContext(this.context);
    this.view.connectToElement(container);

    // 3) Camera + recommended settings
    const cameraSettings = LabelCapture.createRecommendedCameraSettings();
    this.camera = Camera.pickBestGuess();
    await this.camera.applySettings(cameraSettings);
    await this.context.setFrameSource(this.camera);

    // 4) Label definition for Unit Price
    const unitPrice = await new UnitPriceTextBuilder().build("Unit Price");
    const labelDef = await new LabelDefinitionBuilder()
      .addUnitPriceText(unitPrice)
      .build("OpenAisle Label");

    const settings = await new LabelCaptureSettingsBuilder()
      .addLabel(labelDef)
      .build();

    // 5) Capture mode
    this.capture = await LabelCapture.forContext(this.context, settings);

    // 6) Overlay
    this.overlay = await LabelCaptureBasicOverlay.withLabelCaptureForView(
      this.capture,
      this.view
    );

    // 7) Viewfinder
    const vf = new RectangularViewfinder(RectangularViewfinderStyle.Square);
    await this.overlay.setViewfinder(vf);

    // 8) Listener
    this.capture.addListener({
      didUpdateSession: async (
        _capture: LabelCapture,
        session: LabelCaptureSession
      ) => {
        const labels = session.capturedLabels;
        if (!labels.length) return;

        const last = labels[labels.length - 1];
        const priceField = last.fields.find(
          (f) => f.name === "Unit Price"
        );
        const text = priceField?.text;
        const val = text && normalizePrice(text);

        if (val && this.resultCallback) {
          this.resultCallback({
            kind: "price",
            value: val,
            timestamp: Date.now(),
          });
        }
      },
    });

    // 9) Start camera + mode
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
