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
    console.log("[ScanditLabelPriceEngine.start] opts:", opts);

    try {
      const container = opts.containerElement as HTMLElement | null;
      if (!container) {
        throw new Error(
          "[ScanditLabelPriceEngine] No containerElement provided to start()"
        );
      }

      // 1) Context
      this.context = await getScanditContext();
      if (!this.context) {
        throw new Error(
          "[ScanditLabelPriceEngine] getScanditContext() returned null/undefined"
        );
      }
      console.log("[ScanditLabelPriceEngine] got context", this.context);

      // (optional but safe) ensure no leftover modes from barcode, etc.
      try {
        await this.context.removeAllModes();
        console.log("[ScanditLabelPriceEngine] removeAllModes() done");
      } catch (e) {
        console.warn(
          "[ScanditLabelPriceEngine] removeAllModes() failed (non-fatal)",
          e
        );
      }

      // 2) View
      this.view = await DataCaptureView.forContext(this.context);
      console.log("[ScanditLabelPriceEngine] DataCaptureView created", this.view);
      this.view.connectToElement(container);
      console.log(
        "[ScanditLabelPriceEngine] DataCaptureView connected to container"
      );

      // 3) Camera + recommended settings
      const cameraSettings = LabelCapture.createRecommendedCameraSettings();
      this.camera = Camera.pickBestGuess();
      console.log("[ScanditLabelPriceEngine] picked camera", this.camera);

      await this.camera.applySettings(cameraSettings);
      console.log(
        "[ScanditLabelPriceEngine] applied recommended camera settings"
      );

      await this.context.setFrameSource(this.camera);
      console.log("[ScanditLabelPriceEngine] set frame source on context");

      // 4) Label definition for Unit Price
      const unitPrice = await new UnitPriceTextBuilder().build("Unit Price");
      const labelDef = await new LabelDefinitionBuilder()
        .addUnitPriceText(unitPrice)
        .build("OpenAisle Label");

      const settings = await new LabelCaptureSettingsBuilder()
        .addLabel(labelDef)
        .build();
      console.log(
        "[ScanditLabelPriceEngine] label settings built",
        settings
      );

      // 5) Capture mode
      this.capture = await LabelCapture.forContext(this.context, settings);
      console.log(
        "[ScanditLabelPriceEngine] LabelCapture created",
        this.capture
      );

      // 6) Overlay
      this.overlay = await LabelCaptureBasicOverlay.withLabelCaptureForView(
        this.capture,
        this.view
      );
      console.log(
        "[ScanditLabelPriceEngine] LabelCaptureBasicOverlay created",
        this.overlay
      );

      // 7) Viewfinder
      const vf = new RectangularViewfinder(RectangularViewfinderStyle.Square);
      await this.overlay.setViewfinder(vf);
      console.log("[ScanditLabelPriceEngine] viewfinder set");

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

          console.log("[ScanditLabelPriceEngine] didUpdateSession", {
            text,
            val,
            label: last,
          });

          if (val && this.resultCallback) {
            this.resultCallback({
              kind: "price",
              value: val,
              timestamp: Date.now(),
            });
          }
        },
      });
      console.log("[ScanditLabelPriceEngine] listener added");

      // 9) Start camera + mode
      await this.camera.switchToDesiredState(FrameSourceState.On);
      console.log("[ScanditLabelPriceEngine] camera ON");

      await this.capture.setEnabled(true);
      console.log("[ScanditLabelPriceEngine] capture enabled");
    } catch (e) {
      console.error("[ScanditLabelPriceEngine.start] FAILED", e);
      // Re-throw so ScanClient can show a user-friendly error
      throw e;
    }
  }

  async stop() {
    console.log("[ScanditLabelPriceEngine.stop] called");

    if (this.capture) {
      await this.capture.setEnabled(false);
      console.log("[ScanditLabelPriceEngine.stop] capture disabled");
    }
    if (this.camera) {
      await this.camera.switchToDesiredState(FrameSourceState.Off);
      console.log("[ScanditLabelPriceEngine.stop] camera OFF");
    }

    // optional: do NOT dispose context here, it's shared with barcode engine
  }
}
